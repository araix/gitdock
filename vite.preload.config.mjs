import { defineConfig } from 'vite';
import { builtinModules } from 'node:module';
import pkg from './package.json';

// https://vitejs.dev/config
export default defineConfig({
  build: {
    rollupOptions: {
      input: 'src/preload/index.cjs',
      output: {
        format: 'cjs',
        entryFileNames: 'preload.cjs',
      },
      external: [
        'electron',
        ...builtinModules,
        ...builtinModules.map(m => `node:${m}`),
        ...Object.keys(pkg.dependencies || {}),
      ],
    },
  },
});
