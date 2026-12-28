/** Fails if any catalog recording is missing from the bucket. Run: yarn check-audio */
import { checkAudio } from '../src/audio/check-audio';
import { audioUrl } from '../src/catalog/catalog';
import { DUAS } from '../src/catalog/duas';

(async () => {
  const problems = await checkAudio(DUAS.map(audioUrl), async (url) => {
    const res = await fetch(url, { method: 'HEAD' });
    return { status: res.status, contentType: res.headers.get('content-type') };
  });
  for (const p of problems) console.error(p);
  if (problems.length) process.exit(1);
  console.log(`all ${DUAS.length} recordings reachable`);
})();
