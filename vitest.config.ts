import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text'],
      include: ['src/**/*.ts'],
      // These need a real browser (canvas, fetch of the built files): e2e/ runs them.
      exclude: ['src/**/*.d.ts', 'src/main.ts', 'src/core/load.ts', 'src/ui/pixels.ts'],
      thresholds: { statements: 85, branches: 85, functions: 85, lines: 85 },
    },
  },
});
