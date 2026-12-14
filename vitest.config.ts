import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@ctu-planner/schema': path.join(root, 'packages/schema/src/index.ts'),
      '@ctu-planner/regulations': path.join(root, 'packages/regulations/src/index.ts'),
      '@ctu-planner/ui-tokens': path.join(root, 'packages/ui-tokens/src/index.ts'),
      '@ctu-planner/domain': path.join(root, 'packages/domain/src/index.ts'),
      '@ctu-planner/adapters': path.join(root, 'packages/adapters/src/index.ts'),
    },
  },
  test: {
    include: ['packages/*/src/**/*.test.ts', 'apps/*/src/**/*.test.ts'],
    environment: 'node',
  },
});
