import { AUDIO_BASE_URL } from '../config';
import { Dua } from './dua.types';
import { DUAS } from './duas';

export function findById(id: string): Dua | undefined {
  return DUAS.find((d) => d.id === id);
}

/** Current id or a token the old code used. */
export function findByToken(token: string): Dua | undefined {
  return DUAS.find((d) => d.id === token || d.legacyTokens.includes(token));
}

export function findByLegacyIntent(intentName: string): Dua | undefined {
  return DUAS.find((d) => d.legacyIntent === intentName);
}

export function audioUrl(dua: Dua): string {
  return AUDIO_BASE_URL + dua.audioFile;
}
