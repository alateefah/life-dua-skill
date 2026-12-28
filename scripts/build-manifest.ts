/** Copies skill-package/ to build/skill-package/ with the AWS account id filled in. Run: yarn manifest */
import { cpSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { join } from 'path';
import { fillManifest } from '../src/manifest/fill-manifest';

const root = join(__dirname, '..');
const out = join(root, 'build', 'skill-package');

const filled = fillManifest(
  readFileSync(join(root, 'skill-package', 'skill.json'), 'utf8'),
  process.env.AWS_ACCOUNT_ID ?? '',
);
rmSync(out, { recursive: true, force: true });
cpSync(join(root, 'skill-package'), out, { recursive: true });
writeFileSync(join(out, 'skill.json'), filled);
console.log(`wrote ${out}\nNext: yarn push-metadata`);
