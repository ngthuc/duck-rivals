import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// VITE_BASE: đường dẫn gốc khi deploy GitHub Pages (vd. /duck-rivals/). Local dùng '/'.
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [react()],
  server: { port: 5173, host: true },
  preview: { port: 4173 },
  build: { outDir: 'dist', chunkSizeWarningLimit: 700 },
});
