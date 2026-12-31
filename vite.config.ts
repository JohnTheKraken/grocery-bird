import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  server: {
    port: 5182,
    strictPort: false,
  },
  test: {
    environment: 'node',
  },
});
