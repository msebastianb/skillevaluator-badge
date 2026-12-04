import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Relative base so the built app works from any path (a subfolder, GitHub Pages, or file://),
  // not only the domain root.
  base: './',
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1', port: 8791 },
});
