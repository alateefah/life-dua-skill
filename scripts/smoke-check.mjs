// Checks a Lambda response saved to a file. Usage: node scripts/smoke-check.mjs <launch|play|valid> <response.json>
import { readFileSync } from 'node:fs';

const [mode, file] = process.argv.slice(2);
const fail = (why) => {
  console.error(`smoke ${mode} FAILED: ${why}`);
  process.exit(1);
};

let body;
try {
  body = JSON.parse(readFileSync(file, 'utf8'));
} catch (e) {
  fail(`cannot read response: ${e.message}`);
}
if (body?.errorMessage) fail(`Lambda error: ${body.errorMessage}`);

const response = body?.response ?? {};
if (mode === 'launch') {
  const ssml = response.outputSpeech?.ssml ?? '';
  if (!ssml.includes('What would you like to play?')) fail('launch prompt not spoken');
} else if (mode === 'play') {
  const d = response.directives?.[0];
  if (d?.type !== 'AudioPlayer.Play') fail('first directive is not AudioPlayer.Play');
  const url = d.audioItem?.stream?.url ?? '';
  if (!url.endsWith('/morning-dua.mp3')) fail(`unexpected stream url ${url}`);
} else if (mode === 'valid') {
  // Rollback: any real Alexa response will do; the copy may differ between versions.
  const speaks = Boolean(response.outputSpeech?.ssml);
  const plays = response.directives?.[0]?.type === 'AudioPlayer.Play';
  if (body?.version !== '1.0' || !(speaks || plays)) fail('not a valid Alexa response');
} else {
  fail('mode must be launch, play or valid');
}
console.log(`smoke ${mode} ok`);
