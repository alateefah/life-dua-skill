import { readFileSync } from 'fs';
import { join } from 'path';
import { DUAS } from '../src/catalog/duas';
import { normalisePhrase } from '../src/domain/normalise-phrase';
import {
  buildInteractionModel,
  LOCALES,
  serialiseModel,
} from '../src/model/build-interaction-model';
import { HISTORICAL_UTTERANCES } from './fixtures/historical-utterances';

const model = buildInteractionModel(DUAS);
const lm = model.interactionModel.languageModel;
const BUILT_INS = [
  'Cancel',
  'Help',
  'Stop',
  'Fallback',
  'NavigateHome',
  'Pause',
  'Resume',
  'StartOver',
  'Repeat',
  'Next',
  'Previous',
  'LoopOn',
  'LoopOff',
  'ShuffleOn',
  'ShuffleOff',
].map((n) => `AMAZON.${n}Intent`);

describe('interaction model', () => {
  it('invocation name is "life dua"', () => {
    expect(lm.invocationName).toBe('life dua');
  });

  it('no HelloWorldIntent and no legacy custom intents', () => {
    const names = lm.intents.map((i) => i.name);
    for (const n of [
      'HelloWorldIntent',
      'MorningDuaIntent',
      'EveningDuaIntent',
      'AdDuhaIntent',
      'NasfatIntent',
    ]) {
      expect(names).not.toContain(n);
    }
  });

  it('all fifteen built-ins present', () => {
    expect(lm.intents.filter((i) => i.name.startsWith('AMAZON.')).map((i) => i.name)).toEqual(
      BUILT_INS,
    );
  });

  it('PlayDuaIntent has the dua slot and four carrier-phrase samples', () => {
    const play = lm.intents.find((i) => i.name === 'PlayDuaIntent')!;
    expect(play.slots).toEqual([{ name: 'dua', type: 'DUA' }]);
    expect(play.samples).toEqual(['play {dua}', 'start {dua}', 'recite {dua}', 'play the {dua}']);
  });

  it('the slot-only sample lives in its own intent (Amazon guidance)', () => {
    const only = lm.intents.find((i) => i.name === 'DuaOnlyIntent')!;
    expect(only.slots).toEqual([{ name: 'dua', type: 'DUA' }]);
    expect(only.samples).toEqual(['{dua}']);
  });

  it('DUA type has one value per catalog entry with id and synonyms', () => {
    const type = lm.types.find((t) => t.name === 'DUA')!;
    expect(type.values).toEqual(
      DUAS.map((d) => ({ id: d.id, name: { value: d.phrases[0], synonyms: d.phrases.slice(1) } })),
    );
  });

  it.each(LOCALES)('committed %s file matches the generator byte-for-byte', (locale) => {
    const file = join(
      __dirname,
      '..',
      'skill-package',
      'interactionModels',
      'custom',
      `${locale}.json`,
    );
    expect(readFileSync(file, 'utf8')).toBe(serialiseModel(model));
  });

  it('every historical utterance still reaches the same recording', () => {
    const samples = lm.intents
      .filter((i) => i.name === 'PlayDuaIntent' || i.name === 'DuaOnlyIntent')
      .flatMap((i) => i.samples);
    for (const { text, expectedId } of HISTORICAL_UTTERANCES) {
      const spoken = normalisePhrase(text.replace(/^(alexa,? )?(ask life dua to )?/i, ''));
      const hits = DUAS.flatMap((d) =>
        d.phrases
          .filter((p) => samples.some((s) => normalisePhrase(s.replace('{dua}', p)) === spoken))
          .map(() => d.id),
      );
      expect({ text, hits: [...new Set(hits)] }).toEqual({ text, hits: [expectedId] });
    }
  });
});
