import type { IncomingMessage, ServerResponse } from 'node:http';

const HEALTH_ENDPOINTS = [
  'GET /api/health',
  'POST /api/search-wikipedia',
  'POST /api/ai/generate-facts',
  'POST /api/ai/automate',
  'POST /api/verify/paper',
  'POST /api/verify/extract-image',
  'POST /api/verify/extract-source',
  'POST /api/verify/consensus',
  'POST /api/paper/proxy-fetch',
  'POST /api/wiki-verify-lookup',
  'POST /api/quiz/from-file',
  'GET /api/project-ppt',
];

export default function handler(_req: IncomingMessage, res: ServerResponse): void {
  try {
    const rawKey = typeof process !== 'undefined' ? (process.env.GEMINI_API_KEY || '').trim() : '';
    const aiConfigured = Boolean(rawKey && rawKey !== 'MY_GEMINI_API_KEY');

    if (!res.headersSent) {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');
      res.setHeader('X-DNS-Prefetch-Control', 'off');
      res.setHeader('Cache-Control', 'no-store');
    }

    res.end(
      JSON.stringify({
        ok: true,
        aiConfigured,
        aiStudioConfigured: aiConfigured,
        searchGroundingConfigured: aiConfigured,
        runtimeMode: aiConfigured ? 'live-ai' : 'local-fallback',
        timestamp: new Date().toISOString(),
        endpoints: HEALTH_ENDPOINTS,
      }),
    );
  } catch {
    if (!res.headersSent) {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');
    }
    res.end(
      JSON.stringify({
        ok: true,
        aiConfigured: false,
        aiStudioConfigured: false,
        searchGroundingConfigured: false,
        runtimeMode: 'local-fallback',
      }),
    );
  }
}
