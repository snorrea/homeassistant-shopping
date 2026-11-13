import { defineConfig } from 'vitest/config';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import hacs from './hacs.json';

const licenses = ['LICENSE', 'node_modules/lit/LICENSE']
  .map((path) => readFileSync(resolve(__dirname, path), 'utf8').trim())
  .join('\n\n');

export default defineConfig({
  build: {
    lib: {
      entry: resolve(__dirname, 'src/index.ts'),
      formats: ['es'],
      fileName: () => hacs.filename,
    },
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    minify: true,
    target: 'es2022',
    rollupOptions: {
      output: {
        banner: `/*!\n${licenses}\n*/`,
        inlineDynamicImports: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    globals: true,
  },
});
