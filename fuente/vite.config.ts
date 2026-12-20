import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: '../react',
    emptyOutDir: true,
    target: ['es2022', 'safari16'],
    assetsInlineLimit: 0,
  },
});
