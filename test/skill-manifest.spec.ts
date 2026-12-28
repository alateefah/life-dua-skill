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

  it('endpoint unchanged', () => {
    expect(manifest.apis.custom.endpoint.uri).toMatch(
      /:function:e4bf4c6d-4ed4-4bd4-a4f1-a8385c24ea2f:Release_0$/,
    );
  });
});
