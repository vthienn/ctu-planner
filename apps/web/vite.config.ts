import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const packagesDir = path.resolve(__dirname, '../../packages');

export default defineConfig(({ command }) => ({
  base: command === 'build' ? (process.env.VITE_BASE ?? '/app/') : '/',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@ctu-planner/schema': path.join(packagesDir, 'schema/src/index.ts'),
      '@ctu-planner/regulations': path.join(packagesDir, 'regulations/src/index.ts'),
      '@ctu-planner/ui-tokens/tokens.css': path.join(packagesDir, 'ui-tokens/tokens.css'),
      '@ctu-planner/ui-tokens': path.join(packagesDir, 'ui-tokens/src/index.ts'),
      '@ctu-planner/domain': path.join(packagesDir, 'domain/src/index.ts'),
      '@ctu-planner/adapters': path.join(packagesDir, 'adapters/src/index.ts'),
    },
  },
  server: {
    port: 5173,
  },
}));
