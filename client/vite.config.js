import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    headers: {
      // Required so Google Identity Services popup can postMessage credentials back cleanly
      'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    },
  },
});
