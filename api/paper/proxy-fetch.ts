import type { ServerResponse } from 'node:http';
import {
  createEndpointHandler,
  sendJsonSafe,
  type ServerlessRequest,
} from '../_handler.js';

const endpoint = createEndpointHandler('/api/paper/proxy-fetch');

export default async function handler(
  req: ServerlessRequest,
  res: ServerResponse,
): Promise<void> {
  try {
    await endpoint(req, res);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Paper proxy fetch handler failed.';
    console.error('[api/paper/proxy-fetch]', message);
    sendJsonSafe(res, 200, { ok: false, error: message, mode: 'local-fallback' });
  }
}
