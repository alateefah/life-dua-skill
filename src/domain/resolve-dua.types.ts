import { Dua } from '../catalog/dua.types';

/** What the handler extracts from the `dua` slot. */
export type SlotInput = {
  value?: string;
  /** Ids from entity-resolution authorities with status ER_SUCCESS_MATCH. */
  resolutionIds?: readonly string[];
};

export type ResolveResult =
  { kind: 'match'; dua: Dua } | { kind: 'no-match'; heard: string } | { kind: 'empty' };
