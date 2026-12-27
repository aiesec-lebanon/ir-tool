import { cloudflare } from '@cloudflare/vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The browser tests keep their data apart from yours.
const { STATE } = process.env;

export default defineConfig({ plugins: [react(), cloudflare(STATE ? { persistState: { path: STATE } } : {})] });
