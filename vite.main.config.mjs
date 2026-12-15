import { defineConfig } from 'vite';
import { builtinModules } from 'node:module';

// Bundle all pure-JS dependencies into main.js so Electron Forge's Vite plugin
// produces a self-contained app.asar. Only Electron, Node built-ins, and the
// native addon `keytar` stay external (keytar is copied via forge.config.cjs).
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
        'keytar',
        ...builtinModules,
        ...builtinModules.map((m) => `node:${m}`),
      ],
    },
  },
});
