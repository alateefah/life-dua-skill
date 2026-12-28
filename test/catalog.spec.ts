import { DUAS } from '../src/catalog/duas';
import { audioUrl, findById, findByLegacyIntent, findByToken } from '../src/catalog/catalog';

const BASE = 'https://my-dua-alexa-app-bucket.s3.us-east-1.amazonaws.com/';

describe('catalog', () => {
  it('ids are unique', () => {
    const ids = DUAS.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('no phrase appears under two entries', () => {
    const seen = new Map<string, string>();
    for (const d of DUAS) {
      for (const p of d.phrases) {
        const key = p.trim().toLowerCase();
        expect(seen.get(key) ?? d.id).toBe(d.id);
        seen.set(key, d.id);
      }
    }
  });

  it('every entry has audioFile ending .mp3 and at least one phrase', () => {
    for (const d of DUAS) {
      expect(d.audioFile).toMatch(/\.mp3$/);
      expect(d.phrases.length).toBeGreaterThan(0);
    }
  });

  it('legacy tokens are unique across entries', () => {
    const tokens = DUAS.flatMap((d) => d.legacyTokens);
    expect(new Set(tokens).size).toBe(tokens.length);
  });

  it('finds entries by current or legacy token', () => {
    expect(findByToken('morningDuaToken')?.id).toBe('morning-omar-hisham');
    expect(findByToken('nasfat')?.id).toBe('nasfat');
    expect(findByToken('nope')).toBeUndefined();
  });

  it('finds entries by legacy intent', () => {
    expect(findByLegacyIntent('AdDuhaIntent')?.id).toBe('ad-duha');
    expect(findByLegacyIntent('HelloWorldIntent')).toBeUndefined();
  });

  it('builds the audio url from the bucket base', () => {
    expect(audioUrl(findById('nasfat')!)).toBe(`${BASE}nasfat.mp3`);
  });

  it('the four existing URLs are unchanged', () => {
    expect(audioUrl(findById('morning-omar-hisham')!)).toBe(`${BASE}morning-dua.mp3`);
    expect(audioUrl(findById('evening-omar-hisham')!)).toBe(`${BASE}evening-dua.mp3`);
    expect(audioUrl(findById('ad-duha')!)).toBe(`${BASE}ad-duha.mp3`);
    expect(audioUrl(findById('nasfat')!)).toBe(`${BASE}nasfat.mp3`);
  });

  it('the Mufti Menk recordings use the agreed file names', () => {
    expect(audioUrl(findById('morning-mufti-menk')!)).toBe(`${BASE}mufti-menk-morning-dua.mp3`);
    expect(audioUrl(findById('evening-mufti-menk')!)).toBe(`${BASE}mufti-menk-evening-dua.mp3`);
  });
});

import { normalisePhrase } from '../src/domain/normalise-phrase';

describe('catalog phrases after normalisation', () => {
  it('no normalisePhrase collision across entries', () => {
    const seen = new Map<string, string>();
    for (const d of DUAS) {
      for (const p of d.phrases) {
        const key = normalisePhrase(p);
        expect(seen.get(key) ?? d.id).toBe(d.id);
        seen.set(key, d.id);
      }
    }
  });
});

import { controlCommand } from '../src/domain/control-command';

describe('catalog phrases vs playback words', () => {
  it('no catalog phrase is a playback control word', () => {
    for (const d of DUAS) for (const p of d.phrases) expect(controlCommand(p)).toBeNull();
  });
});
