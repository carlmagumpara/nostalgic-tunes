import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vitejs.dev/config/
export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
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
