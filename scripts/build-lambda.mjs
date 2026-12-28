// Bundles the skill into build/lambda/: one CommonJS file + a minimal package.json.
// Runs as-is on the Alexa-hosted Lambda and on a self-hosted Node 24 Lambda.
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'build', 'lambda');
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

await build({
  entryPoints: [join(root, 'src', 'index.ts')],
  outfile: join(out, 'index.js'),
  bundle: true,
  platform: 'node',
  target: 'node18',
  format: 'cjs',
  sourcemap: true,
  logLevel: 'warning',
});

writeFileSync(
  join(out, 'package.json'),
  JSON.stringify({ name: 'life-dua-skill', version, main: 'index.js', private: true }, null, 2) +
    '\n',
);
console.log(`built ${out}`);
