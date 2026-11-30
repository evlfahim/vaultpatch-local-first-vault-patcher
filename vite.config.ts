import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: { outDir: 'dist' },
  test: {
    environment: 'node',
    include: ['core/**/*.test.ts', 'src/**/*.test.ts']
  }
});
