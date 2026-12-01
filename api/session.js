import { createVercelHandler } from '../server/vercel-adapter.js';

// POST /api/session — exchange a verified Auth0 access token for an app cookie.
// GET /api/session — read the current session.
// DELETE /api/session — sign out.
export default createVercelHandler();
