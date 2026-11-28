import { createVercelHandler } from '../server/vercel-adapter.js';

// GET /api/config — tells the browser whether the connected store is public or private.
export default createVercelHandler();
