import { cloudflare } from '@cloudflare/vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  // The real AIESEC, the invented one and the browser tests each keep their own data.
  plugins: [react(), cloudflare({ persistState: { path: process.env.STATE ?? `.cloudflare/state/${mode}` } })],
  // EXPA only sends people back to the address it knows.
  server: { strictPort: true },
}));
