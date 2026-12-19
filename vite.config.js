import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // relative paths, so the build runs from any folder (the screensaver bundle, worner.me/blueprint/explore/)
  server: {
    port: 5173,
    open: true
  },
  build: {
    target: 'esnext',
    minify: false
  }
});

