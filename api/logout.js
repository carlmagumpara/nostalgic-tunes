import { createVercelHandler } from '../server/vercel-adapter.js';

// POST /api/logout — clear the app's httpOnly session cookie.
export default createVercelHandler();
