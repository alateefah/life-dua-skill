/** Pushes the listing and voice model to the existing skill by id. Run: yarn push-metadata */
import { execFileSync } from 'child_process';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { SKILL_ID } from '../src/config';
import { ACCOUNT_PLACEHOLDER } from '../src/manifest/fill-manifest';
import { LOCALES } from '../src/model/build-interaction-model';
import { useLiveIcons } from '../src/manifest/live-icons';
import { pushCommands } from '../src/manifest/push-commands';

const dir = 'build/skill-package';
const manifestPath = join(__dirname, '..', dir, 'skill.json');
if (!existsSync(manifestPath) || readFileSync(manifestPath, 'utf8').includes(ACCOUNT_PLACEHOLDER)) {
  console.error('Run `AWS_ACCOUNT_ID=<12 digits> yarn manifest` first.');
  process.exit(1);
}

const run = (argv: string[]): string =>
  execFileSync(argv[0], argv.slice(1), { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });

const current = run(['ask', 'smapi', 'get-skill-manifest', '-s', SKILL_ID, '-g', 'development']);
if (!current.includes('Life Dua')) {
  console.error(`Skill ${SKILL_ID} did not return the Life Dua manifest; stopping.`);
  process.exit(1);
}
// smapi cannot upload the package's file:// icons: keep the icons the skill already has.
writeFileSync(manifestPath, useLiveIcons(readFileSync(manifestPath, 'utf8'), current));

for (const argv of pushCommands(SKILL_ID, dir, LOCALES)) {
  console.log(argv.join(' '));
  run(argv);
}
console.log(
  'Submitted. Amazon applies these asynchronously: open the developer console, check Build shows ' +
    'no errors for every locale, then submit for certification.',
);
