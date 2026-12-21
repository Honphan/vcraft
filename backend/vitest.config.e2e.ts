import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    fileParallelism: false,
    hookTimeout: 30000,
    testTimeout: 15000,
    root: './',
    include: ['**/*.e2e-spec.ts'],
  },
});
