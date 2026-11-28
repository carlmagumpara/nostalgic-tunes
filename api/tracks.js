import { createVercelHandler } from '../server/vercel-adapter.js';

// GET /api/tracks, POST /api/tracks, DELETE /api/tracks?id=<id>
export default createVercelHandler();
