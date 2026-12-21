import type { ServerResponse } from 'node:http';
import {
  createEndpointHandler,
  sendJsonSafe,
  type ServerlessRequest,
} from '../_handler.js';

const endpoint = createEndpointHandler('/api/verify/paper');

export default async function handler(
  req: ServerlessRequest,
  res: ServerResponse,
): Promise<void> {
  try {
    await endpoint(req, res);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Paper verifier handler failed.';
    console.error('[api/verify/paper]', message);
    sendJsonSafe(res, 200, { error: message, mode: 'local-fallback', citations: [], claims: [] });
  }
}
