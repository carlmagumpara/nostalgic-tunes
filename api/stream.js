import { createVercelHandler } from '../server/vercel-adapter.js';

// GET /api/stream?path=<blob pathname> — proxies audio/artwork, including Range requests.
export default createVercelHandler();
