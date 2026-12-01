import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { blobApiDevServer } from './server/vite-plugin.js';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  // Server-side config shared by the dev API middleware and the Vercel functions.
  ['BLOB_ACCESS', 'AUTH0_DOMAIN', 'AUTH0_AUDIENCE', 'SESSION_SECRET', 'LEGACY_OWNER_SUB']
    .forEach(key => {
      if (env[key]) process.env[key] = env[key];
    });

  return {
    plugins: [
      react(),
      tailwindcss(),
      blobApiDevServer({ token: env.BLOB_READ_WRITE_TOKEN }),
    ],
    resolve: {
      alias: {
        src: fileURLToPath(new URL('./src', import.meta.url)),
        // The package's `browser` entry is missing and its CommonJS entry pulls
        // in Node/React Native readers, so use the shipped browser bundle.
        jsmediatags: fileURLToPath(
          new URL('./node_modules/jsmediatags/dist/jsmediatags.min.js', import.meta.url)
        ),
      },
    },
    build: {
      outDir: 'dist',
      sourcemap: false,
      rolldownOptions: {
        output: {
          manualChunks: id => {
            if (/node_modules\/(react|react-dom|react-router|react-router-dom)\//.test(id)) return 'react';
            return undefined;
          },
        },
      },
    },
  };
});
