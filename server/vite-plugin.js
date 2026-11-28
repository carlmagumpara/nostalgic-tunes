import { Readable } from 'node:stream';
import { handleApiRequest } from './api.js';

/**
 * Runs the same API handlers as the production Vercel Functions during
 * `npm run dev`, so no second server is needed for local development.
 */
export const blobApiDevServer = ({ token } = {}) => ({
  name: 'nostalgic-tunes-blob-api',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const url = req.url || '/';

      if (!url.startsWith('/api/')) {
        next();
        return;
      }

      const chunks = [];

      for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }

      const rawBody = Buffer.concat(chunks).toString('utf8');
      let body = null;

      if (rawBody) {
        try {
          body = JSON.parse(rawBody);
        } catch {
          body = null;
        }
      }

      const host = req.headers.host || 'localhost:5173';
      const protocol = host.startsWith('localhost') ? 'http' : 'https';
      const request = new Request(new URL(url, `${protocol}://${host}`), {
        method: req.method,
        headers: Object.entries(req.headers).reduce((headers, [name, value]) => {
          if (value !== undefined) {
            headers.set(name, Array.isArray(value) ? value.join(', ') : value);
          }
          return headers;
        }, new Headers()),
        body: ['POST', 'PUT', 'PATCH'].includes(req.method) && rawBody ? rawBody : undefined,
      });

      try {
        const result = await handleApiRequest({
          method: req.method,
          url,
          body,
          request,
          token: token || process.env.BLOB_READ_WRITE_TOKEN,
        });

        const headers = result.headers || {};
        res.statusCode = result.status;

        Object.entries(headers).forEach(([name, value]) => {
          res.setHeader(name, value);
        });

        if (result.stream) {
          Readable.fromWeb(result.stream).pipe(res);
          return;
        }

        if (!headers['Content-Type'] && !headers['content-type']) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
        }
        if (!headers['Cache-Control'] && !headers['cache-control']) {
          res.setHeader('Cache-Control', 'no-store');
        }

        res.end(result.data ? JSON.stringify(result.data) : '');
      } catch (error) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: error?.message || 'Unexpected server error' }));
      }
    });
  },
});
