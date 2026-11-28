import { Readable } from 'node:stream';
import { handleApiRequest } from './api.js';

const readBody = async req => {
  const chunks = [];

  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  return Buffer.concat(chunks).toString('utf8');
};

const toWebRequest = (req, rawBody) => {
  const host = req.headers.host || 'localhost';
  const protocol = req.headers['x-forwarded-proto'] || (host.startsWith('localhost') ? 'http' : 'https');
  const url = new URL(req.url || '/', `${protocol}://${host}`);
  const headers = new Headers();

  Object.entries(req.headers).forEach(([name, value]) => {
    if (Array.isArray(value)) {
      value.forEach(item => headers.append(name, item));
    } else if (value !== undefined) {
      headers.set(name, value);
    }
  });

  return new Request(url, {
    method: req.method,
    headers,
    body: ['POST', 'PUT', 'PATCH'].includes(req.method) && rawBody ? rawBody : undefined,
  });
};

export const sendApiResult = (res, result) => {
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
};

/**
 * Creates a Vercel Function handler backed by the shared Blob API logic.
 */
export const createVercelHandler = () => async (req, res) => {
  const rawBody = await readBody(req);
  let body = null;

  if (rawBody) {
    try {
      body = JSON.parse(rawBody);
    } catch {
      body = null;
    }
  }

  const result = await handleApiRequest({
    method: req.method,
    url: req.url,
    body,
    request: toWebRequest(req, rawBody),
    token: process.env.BLOB_READ_WRITE_TOKEN,
  });

  sendApiResult(res, result);
};
