import { readFileSync } from 'fs';
import { join } from 'path';

const manifest = JSON.parse(
  readFileSync(join(__dirname, '..', 'skill-package', 'skill.json'), 'utf8'),
).manifest;
const locales = manifest.publishingInformation.locales;

describe('skill.json', () => {
  it('only the AUDIO_PLAYER interface remains', () => {
    expect(manifest.apis.custom.interfaces).toEqual([{ type: 'AUDIO_PLAYER' }]);
  });

  it.each(['en-US', 'en-GB', 'en-CA', 'en-AU', 'en-IN'])(
    '%s description mentions both Mufti Menk commands and the new resume behaviour',
    (locale) => {
      const d: string = locales[locale].description;
      expect(d).toContain('play Mufti Menk morning dua');
      expect(d).toContain('play Mufti Menk evening dua');
      expect(d).toContain('resume continues where you stopped');
      expect(d).not.toContain('starts from the beginning');
    },
  );

  it('endpoint is the live alias placeholder', () => {
    expect(manifest.apis.custom.endpoint.uri).toBe(
      'arn:aws:lambda:us-east-1:{{AWS_ACCOUNT_ID}}:function:life-dua-skill:live',
    );
  });

  it('no regional endpoints', () => {
    expect(manifest.apis.custom.regions).toBeUndefined();
  });

  it('committed manifest contains no 12-digit account id', () => {
    const raw = readFileSync(join(__dirname, '..', 'skill-package', 'skill.json'), 'utf8');
    expect(raw).not.toMatch(/\d{12}/);
  });
});
