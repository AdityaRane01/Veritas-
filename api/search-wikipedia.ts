import type { ServerResponse } from 'node:http';
import {
  createEndpointHandler,
  sendJsonSafe,
  type ServerlessRequest,
} from './_handler.js';

const endpoint = createEndpointHandler('/api/search-wikipedia');

export default async function handler(
  req: ServerlessRequest,
  res: ServerResponse,
): Promise<void> {
  try {
    await endpoint(req, res);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Wikipedia search handler failed.';
    sendJsonSafe(res, 500, { error: message });
  }
}
