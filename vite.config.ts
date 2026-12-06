import { defineConfig } from 'vite';
import { normalizeBase } from './src/deploy.ts';

export default defineConfig({
  base: normalizeBase(process.env.BASE_PATH),
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
  build: { target: 'es2022', sourcemap: false },
});
