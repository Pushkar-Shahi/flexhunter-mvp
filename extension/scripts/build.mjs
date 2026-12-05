// The two extension pages and the background worker are modules; scripts that run inside
// web pages must be single classic files, so each is built on its own.
import { build } from 'vite';

await build();

for (const [name, entry] of [['page', 'src/page/main.js'], ['site', 'src/site/handoff.js']]) {
  await build({
    configFile: false,
    publicDir: false,
    logLevel: 'warn',
    build: {
      outDir: 'dist',
      emptyOutDir: false,
      lib: { entry, formats: ['iife'], name: `flexhunter_${name}`, fileName: () => `${name}.js` }
    }
  });
}
