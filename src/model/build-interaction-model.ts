import { Dua } from '../catalog/dua.types';
import { InteractionModelFile, ModelIntent } from './interaction-model.types';

export const LOCALES = ['en-US', 'en-GB', 'en-CA', 'en-AU', 'en-IN'] as const;

const INVOCATION_NAME = 'life dua';

const PLAY_SAMPLES = ['play {dua}', 'start {dua}', 'recite {dua}', 'play the {dua}'];

/** Required for a skill that uses the AudioPlayer interface, plus Fallback and NavigateHome. */
const BUILT_IN_INTENTS = [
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
].map((n): ModelIntent => ({ name: `AMAZON.${n}Intent`, samples: [] }));

export function buildInteractionModel(duas: readonly Dua[]): InteractionModelFile {
  return {
    interactionModel: {
      languageModel: {
        invocationName: INVOCATION_NAME,
        intents: [
          { name: 'PlayDuaIntent', slots: [{ name: 'dua', type: 'DUA' }], samples: PLAY_SAMPLES },
          // Amazon guidance: a slot-only sample belongs in its own intent.
          { name: 'DuaOnlyIntent', slots: [{ name: 'dua', type: 'DUA' }], samples: ['{dua}'] },
          ...BUILT_IN_INTENTS,
        ],
        types: [
          {
            name: 'DUA',
            values: duas.map((d) => ({
              id: d.id,
              name: { value: d.phrases[0], synonyms: d.phrases.slice(1) },
            })),
          },
        ],
      },
    },
  };
}

export function serialiseModel(model: InteractionModelFile): string {
  return JSON.stringify(model, null, 2) + '\n';
}
