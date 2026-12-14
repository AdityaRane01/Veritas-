import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Express } from 'express';
import { createApiApp } from '../serverApi.ts';

type ServerlessRequest = IncomingMessage & {
  body?: unknown;
  _body?: boolean;
  readableEnded?: boolean;
};

type ServerlessHandler = (req: ServerlessRequest, res: ServerResponse) => Promise<void> | void;

let cachedApp: Express | null = null;

function getApiApp(): Express {
  if (!cachedApp) {
    cachedApp = createApiApp().app;
  }
  return cachedApp;
}

function getMaxBodyBytesForPath(pathname: string): number {
  if (pathname === '/api/verify/paper' || pathname === '/api/quiz/from-file') {
    return 12 * 1024 * 1024;
  }
  if (pathname === '/api/paper/proxy-fetch') {
    return 64 * 1024;
  }
  return 256 * 1024;
}

function normalizeRequestUrl(req: ServerlessRequest, expectedPath?: string): string {
  const rawUrl = typeof req.url === 'string' && req.url.length > 0 ? req.url : '/';
  const qIndex = rawUrl.indexOf('?');
  const pathname = qIndex >= 0 ? rawUrl.slice(0, qIndex) : rawUrl;
  const search = qIndex >= 0 ? rawUrl.slice(qIndex) : '';

  if (expectedPath && !pathname.startsWith('/api/')) {
    req.url = `${expectedPath}${search}`;
    return expectedPath;
  }
  return pathname;
}

/**
 * Bridges Vercel's `@vercel/node` runtime (which pre-reads the HTTP stream and exposes
 * a lazy `req.body` getter) with Express's `express.json()` middleware. Without marking
 * `req._body = true`, Express attempts to re-read an already-drained stream and wipes
 * `req.body` to `{}`.
 */
function bridgePreParsedBody(
  req: ServerlessRequest,
  res: ServerResponse,
  pathname: string,
): boolean {
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }

  const hasOwnBodyProp = Object.prototype.hasOwnProperty.call(req, 'body');
  const streamDrained = Boolean(req.readableEnded);
  if (!hasOwnBodyProp && !streamDrained) {
    return true;
  }

  let preBody: unknown;
  try {
    preBody = req.body;
  } catch {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Invalid JSON request body.' }));
    return false;
  }

  if (preBody === undefined) {
    return true;
  }

  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  const maxBytes = getMaxBodyBytesForPath(pathname);

  let materialized: unknown = preBody;
  if (Buffer.isBuffer(preBody)) {
    if (preBody.byteLength > maxBytes) {
      res.statusCode = 413;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'Request payload exceeds the maximum allowed size.' }));
      return false;
    }
    if (contentType.includes('json')) {
      try {
        const text = preBody.toString('utf8').trim();
        materialized = text ? JSON.parse(text) : {};
      } catch {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: 'Invalid JSON request body.' }));
        return false;
      }
    }
  } else if (typeof preBody === 'string') {
    if (Buffer.byteLength(preBody, 'utf8') > maxBytes) {
      res.statusCode = 413;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'Request payload exceeds the maximum allowed size.' }));
      return false;
    }
    if (contentType.includes('json')) {
      try {
        const trimmed = preBody.trim();
        materialized = trimmed ? JSON.parse(trimmed) : {};
      } catch {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: 'Invalid JSON request body.' }));
        return false;
      }
    }
  } else if (typeof preBody === 'object' && preBody !== null) {
    try {
      const approxBytes = Buffer.byteLength(JSON.stringify(preBody), 'utf8');
      if (approxBytes > maxBytes) {
        res.statusCode = 413;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: 'Request payload exceeds the maximum allowed size.' }));
        return false;
      }
    } catch {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'Invalid request body structure.' }));
      return false;
    }
  }

  Object.defineProperty(req, 'body', {
    value: materialized,
    writable: true,
    enumerable: true,
    configurable: true,
  });
  req._body = true;
  return true;
}

function applySecurityHeaders(res: ServerResponse): void {
  if (!res.headersSent) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Cache-Control', 'no-store');
  }
}

export function createEndpointHandler(expectedPath?: string): ServerlessHandler {
  return (req: ServerlessRequest, res: ServerResponse): Promise<void> => {
    applySecurityHeaders(res);
    const pathname = normalizeRequestUrl(req, expectedPath);
    if (!bridgePreParsedBody(req, res, pathname)) {
      return Promise.resolve();
    }

    const app = getApiApp();
    return new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };

      res.once('finish', done);
      res.once('close', done);

      app(req as never, res as never, (err?: unknown) => {
        if (!res.headersSent) {
          if (err) {
            const status =
              typeof err === 'object' && err !== null && 'status' in err
                ? Number((err as { status?: number }).status)
                : 500;
            const safeStatus = status >= 400 && status < 600 ? status : 500;
            const message = err instanceof Error ? err.message : 'Internal API error.';
            res.statusCode = safeStatus;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: message }));
          } else {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(
              JSON.stringify({
                error: `API endpoint not found: ${req.method || 'GET'} ${pathname}`,
              }),
            );
          }
        }
        done();
      });
    });
  };
}
