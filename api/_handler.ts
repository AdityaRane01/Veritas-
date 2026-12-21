import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Express } from 'express';

export type ServerlessRequest = IncomingMessage & {
  body?: unknown;
  _body?: boolean;
  readableEnded?: boolean;
};

export type ServerlessHandler = (
  req: ServerlessRequest,
  res: ServerResponse,
) => Promise<void> | void;

let cachedApp: Express | null = null;
let cachedAppPromise: Promise<Express> | null = null;

async function getApiApp(): Promise<Express> {
  if (cachedApp) return cachedApp;
  if (!cachedAppPromise) {
    cachedAppPromise = import('../serverApi.js')
      .then((mod) => {
        const app = mod.createApiApp().app;
        cachedApp = app;
        return app;
      })
      .catch((err) => {
        cachedAppPromise = null;
        throw err;
      });
  }
  return cachedAppPromise;
}

export function sendJsonSafe(
  res: ServerResponse,
  statusCode: number,
  payload: Record<string, unknown>,
): void {
  try {
    if (res.writableEnded) return;
    if (!res.headersSent) {
      res.statusCode = statusCode;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');
    }
    res.end(JSON.stringify(payload));
  } catch {
    // Ignore secondary stream write errors if the client disconnected
  }
}

function getMaxBodyBytesForPath(pathname: string): number {
  if (pathname === '/api/verify/paper' || pathname === '/api/quiz/from-file') {
    return 12 * 1024 * 1024;
  }
  if (pathname === '/api/verify/extract-source') {
    return 10 * 1024 * 1024;
  }
  if (pathname === '/api/verify/extract-image') {
    return 8 * 1024 * 1024;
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

function safeParseJsonString(raw: string): { ok: true; value: unknown } | { ok: false } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: {} };
  try {
    return { ok: true, value: JSON.parse(trimmed) };
  } catch {
    return { ok: false };
  }
}

function attachParsedBody(
  req: ServerlessRequest,
  materialized: unknown,
): ServerlessRequest {
  try {
    const descriptor = Object.getOwnPropertyDescriptor(req, 'body');
    if (!descriptor || descriptor.configurable !== false) {
      Object.defineProperty(req, 'body', {
        value: materialized,
        writable: true,
        enumerable: true,
        configurable: true,
      });
      req._body = true;
      return req;
    }
    if (descriptor.writable) {
      req.body = materialized;
      req._body = true;
      return req;
    }
  } catch {
    // Fall through to Proxy wrapper when Vercel freezes req.body as a read-only getter
  }

  return new Proxy(req, {
    get(target, prop) {
      if (prop === 'body') return materialized;
      if (prop === '_body') return true;
      const val = Reflect.get(target, prop, target);
      return typeof val === 'function' ? val.bind(target) : val;
    },
    set(target, prop, value) {
      if (prop === 'body' || prop === '_body') {
        return true;
      }
      return Reflect.set(target, prop, value, target);
    },
    has(target, prop) {
      if (prop === 'body' || prop === '_body') return true;
      return Reflect.has(target, prop);
    },
  });
}

async function readStreamWithLimit(
  req: ServerlessRequest,
  maxBytes: number,
): Promise<{ ok: true; raw: string } | { ok: false; status: number; error: string }> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let settled = false;
    const finish = (result: { ok: true; raw: string } | { ok: false; status: number; error: string }) => {
      if (!settled) {
        settled = true;
        resolve(result);
      }
    };
    req.on('data', (chunk: Buffer | string) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, 'utf8');
      total += buf.byteLength;
      if (total > maxBytes) {
        finish({ ok: false, status: 413, error: 'Request payload exceeds the maximum allowed size.' });
        return;
      }
      chunks.push(buf);
    });
    req.on('end', () => {
      finish({ ok: true, raw: Buffer.concat(chunks).toString('utf8') });
    });
    req.on('error', (err) => {
      finish({
        ok: false,
        status: 400,
        error: err instanceof Error ? err.message : 'Failed to read request body.',
      });
    });
  });
}

/**
 * Safely parses `req.body` across Vercel `@vercel/node` (pre-parsed object, raw JSON string,
 * Buffer, frozen getter) and standard Node HTTP streams without ever throwing.
 */
async function bridgePreParsedBody(
  req: ServerlessRequest,
  res: ServerResponse,
  pathname: string,
): Promise<ServerlessRequest | null> {
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return req;
  }

  const maxBytes = getMaxBodyBytesForPath(pathname);
  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  const hasBodyProp = 'body' in req;
  const streamDrained = Boolean(req.readableEnded);

  let preBody: unknown;
  if (hasBodyProp) {
    try {
      preBody = req.body;
    } catch {
      sendJsonSafe(res, 400, { error: 'Invalid JSON request body.', mode: 'local-fallback' });
      return null;
    }
  }

  // Raw stream case: read manually when req.body wasn't pre-populated
  if (preBody === undefined && !streamDrained && typeof req.on === 'function') {
    const read = await readStreamWithLimit(req, maxBytes);
    if (!read.ok) {
      sendJsonSafe(res, read.status, { error: read.error, mode: 'local-fallback' });
      return null;
    }
    const parsed = safeParseJsonString(read.raw);
    if (!parsed.ok) {
      sendJsonSafe(res, 400, { error: 'Invalid JSON request body.', mode: 'local-fallback' });
      return null;
    }
    return attachParsedBody(req, parsed.value);
  }

  if (preBody === undefined || preBody === null) {
    return attachParsedBody(req, {});
  }

  let materialized: unknown = preBody;
  if (Buffer.isBuffer(preBody)) {
    if (preBody.byteLength > maxBytes) {
      sendJsonSafe(res, 413, { error: 'Request payload exceeds the maximum allowed size.', mode: 'local-fallback' });
      return null;
    }
    const text = preBody.toString('utf8');
    if (contentType.includes('json') || text.trim().startsWith('{') || text.trim().startsWith('[')) {
      const parsed = safeParseJsonString(text);
      if (!parsed.ok) {
        sendJsonSafe(res, 400, { error: 'Invalid JSON request body.', mode: 'local-fallback' });
        return null;
      }
      materialized = parsed.value;
    }
  } else if (typeof preBody === 'string') {
    if (Buffer.byteLength(preBody, 'utf8') > maxBytes) {
      sendJsonSafe(res, 413, { error: 'Request payload exceeds the maximum allowed size.', mode: 'local-fallback' });
      return null;
    }
    const trimmed = preBody.trim();
    if (!trimmed) {
      materialized = {};
    } else if (contentType.includes('json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
      const parsed = safeParseJsonString(trimmed);
      if (!parsed.ok) {
        sendJsonSafe(res, 400, { error: 'Invalid JSON request body.', mode: 'local-fallback' });
        return null;
      }
      materialized = parsed.value;
    }
  } else if (typeof preBody === 'object') {
    try {
      const approxBytes = Buffer.byteLength(JSON.stringify(preBody), 'utf8');
      if (approxBytes > maxBytes) {
        sendJsonSafe(res, 413, { error: 'Request payload exceeds the maximum allowed size.', mode: 'local-fallback' });
        return null;
      }
    } catch {
      sendJsonSafe(res, 400, { error: 'Invalid request body structure.', mode: 'local-fallback' });
      return null;
    }
  }

  return attachParsedBody(req, materialized);
}

function applySecurityHeaders(res: ServerResponse): void {
  if (!res.headersSent) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Cache-Control', 'no-store');
  }
}

export function createEndpointHandler(expectedPath?: string): ServerlessHandler {
  return async (req: ServerlessRequest, res: ServerResponse): Promise<void> => {
    try {
      applySecurityHeaders(res);
      const pathname = normalizeRequestUrl(req, expectedPath);
      const safeReq = await bridgePreParsedBody(req, res, pathname);
      if (!safeReq) {
        return;
      }

      const app = await getApiApp();
      await new Promise<void>((resolve) => {
        let settled = false;
        const done = () => {
          if (!settled) {
            settled = true;
            resolve();
          }
        };

        res.once('finish', done);
        res.once('close', done);

        try {
          app(safeReq as never, res as never, (err?: unknown) => {
            if (!res.headersSent && !res.writableEnded) {
              if (err) {
                const status =
                  typeof err === 'object' && err !== null && 'status' in err
                    ? Number((err as { status?: number }).status)
                    : 500;
                const safeStatus = status >= 400 && status < 600 ? status : 500;
                const message = err instanceof Error ? err.message : 'Internal API error.';
                console.error(`[api:${pathname}]`, message);
                sendJsonSafe(res, safeStatus, { error: message, mode: 'local-fallback' });
              } else {
                sendJsonSafe(res, 404, {
                  error: `API endpoint not found: ${req.method || 'GET'} ${pathname}`,
                  mode: 'local-fallback',
                });
              }
            }
            done();
          });
        } catch (syncErr) {
          const message =
            syncErr instanceof Error ? syncErr.message : 'Unexpected server error.';
          console.error(`[api:${pathname}:sync]`, message);
          sendJsonSafe(res, 500, { error: message, mode: 'local-fallback' });
          done();
        }
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Internal serverless API error.';
      console.error(`[api:${expectedPath || 'unknown'}]`, message);
      sendJsonSafe(res, 500, { error: message, mode: 'local-fallback' });
    }
  };
}
