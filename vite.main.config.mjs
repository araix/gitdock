import { defineConfig } from 'vite';
import { builtinModules } from 'node:module';
import pkg from './package.json';

// https://vitejs.dev/config
export default defineConfig({
  build: {
    lib: {
      entry: 'src/main/index.js',
      fileName: () => 'main.js',
      formats: ['es'],
    },
    rollupOptions: {
      external: [
        'electron',
        ...builtinModules,
        ...builtinModules.map(m => `node:${m}`),
        ...Object.keys(pkg.dependencies || {}),
      ],
    },
  },
});
