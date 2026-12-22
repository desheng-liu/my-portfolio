import { readdir, readFile, writeFile } from 'node:fs/promises';
import { defineConfig } from 'astro/config';

// Start downloading the 3D scene with the page instead of after the first script has run.
const preloadScene = {
  name: 'preload-scene',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      const page = new URL('index.html', dir), html = await readFile(page, 'utf8');
      const scene = (await readdir(new URL('_astro/', dir))).find((f) => /^scene\..*\.js$/.test(f));
      if (!scene) throw new Error('preload-scene: scene chunk not found');
      await writeFile(page, html.replace('</head>', `<link rel="modulepreload" href="/_astro/${scene}"></head>`));
    },
  },
};

export default defineConfig({ build: { inlineStylesheets: 'always' }, integrations: [preloadScene] });
