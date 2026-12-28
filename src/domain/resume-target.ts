import { findByToken } from '../catalog/catalog';
import { AudioPlayerState, ResumeTarget } from './resume-target.types';

/**
 * What to play for resume / repeat, from the player state Alexa sends with every request.
 * A finished recording counts only when `includeFinished` (repeat / start over).
 */
export function resumeTarget(
  state: AudioPlayerState | undefined,
  opts: { includeFinished?: boolean } = {},
): ResumeTarget | null {
  if (!state?.token) return null;
  if (state.playerActivity === 'FINISHED' && !opts.includeFinished) return null;
  const dua = findByToken(state.token);
  if (!dua) return null;
  return { dua, offsetMs: state.offsetInMilliseconds ?? 0 };
}
