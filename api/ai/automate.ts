import type { ServerResponse } from 'node:http';
import {
  createEndpointHandler,
  sendJsonSafe,
  type ServerlessRequest,
} from '../_handler.js';

const endpoint = createEndpointHandler('/api/ai/automate');

export default async function handler(
  req: ServerlessRequest,
  res: ServerResponse,
): Promise<void> {
  try {
    await endpoint(req, res);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI automate handler failed.';
    console.error('[api/ai/automate]', message);
    sendJsonSafe(res, 200, { error: message, mode: 'local-fallback', fallbackUsed: true });
  }
}
