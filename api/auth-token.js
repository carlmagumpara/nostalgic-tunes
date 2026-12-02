import { createVercelHandler } from '../server/vercel-adapter.js';

// POST /api/auth-token — server-side OAuth authorization-code + PKCE exchange
// against Auth0 (adds AUTH0_CLIENT_SECRET server-side); verifies id_token.
export default createVercelHandler();
