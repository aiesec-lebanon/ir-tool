import { cloudflare } from '@cloudflare/vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  // The real AIESEC, the invented one and the browser tests each keep their own data.
  plugins: [react(), cloudflare({ persistState: { path: process.env.STATE ?? `.cloudflare/state/${mode}` } })],
  // AIESEC only sends people back to an address it knows: http://localhost:3000/api/auth/callback.
  server: { port: mode === 'development' ? 3000 : 5173, strictPort: true },
}));
