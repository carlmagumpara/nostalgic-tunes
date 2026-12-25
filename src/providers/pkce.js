const base64Url = bytes => btoa(String.fromCharCode(...bytes))
  .replace(/\+/g, '-')
  .replace(/\//g, '_')
  .replace(/=+$/, '');

/** Random URL-safe string, used for the OAuth `state` parameter. */
export const randomToken = (byteLength = 16) => base64Url(crypto.getRandomValues(new Uint8Array(byteLength)));

/** PKCE verifier and its S256 challenge. No client secret is involved. */
export const createPkcePair = async () => {
  const verifier = randomToken(48);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return { verifier, challenge: base64Url(new Uint8Array(digest)) };
};
