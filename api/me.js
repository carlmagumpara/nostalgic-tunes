import { createVercelHandler } from '../server/vercel-adapter.js';

// GET /api/me — current server session user, or 401.
export default createVercelHandler();
