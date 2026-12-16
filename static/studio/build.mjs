import esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.join(__dirname, 'src');
const distDir = path.join(__dirname, 'dist');

fs.mkdirSync(distDir, { recursive: true });

await esbuild.build({
  entryPoints: [path.join(srcDir, 'app.js')],
  bundle: true,
  format: 'iife',
  target: ['es2020'],
  outfile: path.join(distDir, 'app.js'),
  minify: true,
});

fs.copyFileSync(path.join(srcDir, 'index.html'), path.join(distDir, 'index.html'));
fs.copyFileSync(path.join(srcDir, 'styles.css'), path.join(distDir, 'styles.css'));

console.log('Built static/studio/dist successfully.');
