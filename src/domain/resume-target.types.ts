import { Dua } from '../catalog/dua.types';

/** The parts of `context.AudioPlayer` the skill reads. */
export type AudioPlayerState = {
  token?: string;
  offsetInMilliseconds?: number;
  playerActivity?: string;
};

export type ResumeTarget = { dua: Dua; offsetMs: number };
