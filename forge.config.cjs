const fs = require('node:fs');
const path = require('node:path');
const { FusesPlugin } = require('@electron-forge/plugin-fuses');
const { FuseV1Options, FuseVersion } = require('@electron/fuses');

module.exports = {
  hooks: {
    // @electron-forge/plugin-vite omits node_modules/ from app.asar, so copy
    // the external native addon `keytar` (zero runtime sub-deps) explicitly.
    packageAfterCopy: async (_forgeConfig, buildPath) => {
      const srcDir = path.join(__dirname, 'node_modules', 'keytar');
      const destDir = path.join(buildPath, 'node_modules', 'keytar');
      const filesToCopy = [
        'package.json',
        path.join('lib', 'keytar.js'),
        path.join('build', 'Release', 'keytar.node'),
      ];
      for (const rel of filesToCopy) {
        const src = path.join(srcDir, rel);
        const dest = path.join(destDir, rel);
        if (!fs.existsSync(src)) {
          throw new Error(`Missing required native addon file: ${src}`);
        }
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.copyFileSync(src, dest);
      }
    },
  },
  packagerConfig: {
    name: 'GitDock',
    appBundleId: 'com.araixrand.gitdock',
    appCategoryType: 'public.app-category.developer-tools',
    darwinDarkModeSupport: true,
    asar: {
      // Unpack native addons (e.g. keytar.node) so they load cleanly in production builds
      unpack: '**/*.{node,dll,dylib,so}',
    },
    icon: './assets/icon',
    extraResource: ['./assets/icon.png'],
  },
  rebuildConfig: {},
  makers: [
    {
      name: '@electron-forge/maker-squirrel',
      config: {
        name: 'GitDock',
        authors: 'Araix Rand',
        description: 'Compact, keyboard-first desktop Git client for developers',
        setupIcon: './assets/icon.ico',
      },
    },
    {
      name: '@electron-forge/maker-zip',
      platforms: ['darwin'],
    },
    {
      name: '@electron-forge/maker-deb',
      config: {
        options: {
          name: 'gitdock',
          bin: 'GitDock',
          productName: 'GitDock',
          genericName: 'Git Client',
          categories: ['Development'],
          icon: './assets/icon.png',
          maintainer: 'Araix Rand <hi@araixrand.com>',
        },
      },
    },
    {
      name: '@electron-forge/maker-rpm',
      config: {
        options: {
          name: 'gitdock',
          bin: 'GitDock',
          productName: 'GitDock',
          genericName: 'Git Client',
          categories: ['Development'],
          icon: './assets/icon.png',
        },
      },
    },
  ],
  plugins: [
    {
      name: '@electron-forge/plugin-vite',
      config: {
        build: [
          {
            entry: 'src/main/index.js',
            config: 'vite.main.config.mjs',
            target: 'main',
          },
          {
            entry: 'src/preload/index.cjs',
            config: 'vite.preload.config.mjs',
            target: 'preload',
          },
        ],
        renderer: [
          {
            name: 'main_window',
            config: 'vite.renderer.config.mjs',
          },
        ],
      },
    },
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};
