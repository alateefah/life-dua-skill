import { execFileSync } from 'child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { createSkillBuilder } from '../src/skill';

const root = join(__dirname, '..');
const fixture = (name: string) =>
  JSON.parse(readFileSync(join(__dirname, 'fixtures', 'smoke', name), 'utf8'));
const dir = mkdtempSync(join(tmpdir(), 'smoke-'));

const check = (mode: string, body: unknown): number => {
  const file = join(dir, `${mode}-${Math.random()}.json`);
  writeFileSync(file, JSON.stringify(body));
  try {
    execFileSync('node', [join(root, 'scripts', 'smoke-check.mjs'), mode, file], {
      stdio: 'pipe',
    });
    return 0;
  } catch (e) {
    return (e as { status: number }).status;
  }
};

const run = (name: string) => createSkillBuilder().create().invoke(fixture(name));

describe('smoke events', () => {
  it('launch response passes the launch check', async () => {
    expect(check('launch', await run('launch.json'))).toBe(0);
  });

  it('play response passes the play check', async () => {
    expect(check('play', await run('play-morning-dua.json'))).toBe(0);
  });

  it('a response with no speech fails the launch check', () => {
    expect(check('launch', { version: '1.0', response: {} })).toBe(1);
  });

  it('a launch response fails the play check', async () => {
    expect(check('play', await run('launch.json'))).toBe(1);
  });

  it('a Lambda error payload fails both checks', () => {
    expect(check('launch', { errorMessage: 'x' })).toBe(1);
    expect(check('play', { errorMessage: 'x' })).toBe(1);
  });

  it('valid mode accepts any real Alexa response, even if the copy changed', async () => {
    const r = (await run('launch.json')) as { response: { outputSpeech: { ssml: string } } };
    r.response.outputSpeech.ssml = '<speak>Something new</speak>';
    expect(check('valid', r)).toBe(0);
  });

  it('valid mode rejects the placeholder stub and Lambda errors', () => {
    expect(check('valid', {})).toBe(1);
    expect(check('valid', { errorMessage: 'x' })).toBe(1);
  });
});
