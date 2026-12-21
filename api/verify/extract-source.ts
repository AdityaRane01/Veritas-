import type { ServerResponse } from 'node:http';
import {
  createEndpointHandler,
  sendJsonSafe,
  type ServerlessRequest,
} from '../_handler.js';

const endpoint = createEndpointHandler('/api/verify/extract-source');

export default async function handler(
  req: ServerlessRequest,
  res: ServerResponse,
): Promise<void> {
  try {
    await endpoint(req, res);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Source claim extraction handler failed.';
    sendJsonSafe(res, 500, { error: message });
  }
}
