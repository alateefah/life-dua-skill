import { findById } from '../catalog/catalog';
import { DUAS } from '../catalog/duas';
import { normalisePhrase } from './normalise-phrase';
import { ResolveResult, SlotInput } from './resolve-dua.types';

export function resolveDua(slot: SlotInput | undefined): ResolveResult {
  for (const id of slot?.resolutionIds ?? []) {
    const dua = findById(id);
    if (dua) return { kind: 'match', dua };
  }

  const heard = slot?.value?.trim() ?? '';
  if (!heard) return { kind: 'empty' };

  const wanted = normalisePhrase(heard);
  const dua = DUAS.find((d) => d.phrases.some((p) => normalisePhrase(p) === wanted));
  return dua ? { kind: 'match', dua } : { kind: 'no-match', heard };
}
