import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const file = (path) => readFileSync(path, 'utf8');
const embed = (path, type) => 'data:' + type + ';base64,' + readFileSync(path).toString('base64');
const sans = '@fontsource-variable/dm-sans';
const mono = '@fontsource/ibm-plex-mono';

const bundle = await build({
  entryPoints: ['src/app.js'],
  bundle: true, minify: true, write: false, format: 'iife', target: 'es2020',
  legalComments: 'inline'
});
const css = file('src/style.css')
  .replace('SANS_FONT', embed(require.resolve(sans + '/files/dm-sans-latin-wght-normal.woff2'), 'font/woff2'))
  .replace('MONO_FONT', embed(require.resolve(mono + '/files/ibm-plex-mono-latin-500-normal.woff2'), 'font/woff2'));
const notices = [sans + '/LICENSE', mono + '/LICENSE', 'three/LICENSE', 'qrcode/license']
  .map(path => file('node_modules/' + path)).join('\n\n');
const poster = process.env.RENDER_POSTER ? '' : embed('src/trefoil.webp', 'image/webp');
const html = file('src/index.html')
  .replace('/* STYLE */', () => css)
  .replace('POSTER', poster)
  .replace('/* APPLICATION */', () => bundle.outputFiles[0].text)
  .replace('THIRD_PARTY_LICENSES', () => notices.replaceAll('--', '- -'));
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', html);
copyFileSync('src/_headers', 'dist/_headers');
console.log('Built dist/index.html (' + Math.round(Buffer.byteLength(html) / 1024) + ' KiB)');
