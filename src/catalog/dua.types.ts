export interface Dua {
  /** Stable key: the DUA slot value id and the AudioPlayer token. Never change once live. */
  id: string;
  /** Spoken in "Playing …" and in the help list. */
  title: string;
  /** Object key in the audio bucket. */
  audioFile: string;
  /** What people may say; phrases[0] is the slot value, the rest are synonyms. */
  phrases: readonly string[];
  /** Tokens the pre-catalog code used, so paused audio can still resume. */
  legacyTokens: readonly string[];
  /** Intent the pre-catalog voice model used for this recording. */
  legacyIntent?: string;
}
