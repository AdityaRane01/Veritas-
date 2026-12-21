import type { ServerResponse } from 'node:http';
import {
  createEndpointHandler,
  sendJsonSafe,
  type ServerlessRequest,
} from './_handler.js';

const endpoint = createEndpointHandler('/api/wiki-verify-lookup');

export default async function handler(
  req: ServerlessRequest,
  res: ServerResponse,
): Promise<void> {
  try {
    await endpoint(req, res);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Wikipedia verify lookup handler failed.';
    console.error('[api/wiki-verify-lookup]', message);
    sendJsonSafe(res, 200, { error: message, mode: 'local-fallback', pages: [], related: [] });
  }
}
