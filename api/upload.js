import { createVercelHandler } from '../server/vercel-adapter.js';

// POST /api/upload — issues short-lived client upload tokens for Vercel Blob.
export default createVercelHandler();
