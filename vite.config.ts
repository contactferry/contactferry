import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    target: 'chrome120',
    // The preload polyfill calls fetch(); extension pages do not need it.
    modulePreload: false,
    rollupOptions: { input: 'popup.html' },
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
  },
});
