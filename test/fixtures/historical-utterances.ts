/**
 * Every phrase that worked before the catalog (samples of the 2026-12-28 voice model, minus the
 * template's HelloWorldIntent, plus the play commands on the public instructions page), with the
 * recording it played. These must keep reaching the same recording.
 */
export const HISTORICAL_UTTERANCES: readonly { text: string; expectedId: string }[] = [
  // MorningDuaIntent
  { text: 'play muslim morning prayer', expectedId: 'morning-omar-hisham' },
  { text: 'Alexa ask Life dua to play morning dua', expectedId: 'morning-omar-hisham' },
  { text: 'morning dua', expectedId: 'morning-omar-hisham' },
  { text: 'start morning dua', expectedId: 'morning-omar-hisham' },
  { text: 'play morning dua', expectedId: 'morning-omar-hisham' },
  // EveningDuaIntent
  { text: 'play muslim evening prayer', expectedId: 'evening-omar-hisham' },
  { text: 'Ask Life dua to play evening dua', expectedId: 'evening-omar-hisham' },
  { text: 'Alexa ask Life dua to play evening dua', expectedId: 'evening-omar-hisham' },
  { text: 'play evening dua', expectedId: 'evening-omar-hisham' },
  { text: 'start evening dua', expectedId: 'evening-omar-hisham' },
  { text: 'evening dua', expectedId: 'evening-omar-hisham' },
  // AdDuhaIntent
  { text: 'play suratul duha', expectedId: 'ad-duha' },
  { text: 'start suratul duha', expectedId: 'ad-duha' },
  { text: 'recite suratul duha', expectedId: 'ad-duha' },
  { text: 'recite ad duha', expectedId: 'ad-duha' },
  { text: 'start ad duha', expectedId: 'ad-duha' },
  { text: 'play ad duha', expectedId: 'ad-duha' },
  { text: 'start duha', expectedId: 'ad-duha' },
  { text: 'recite duha', expectedId: 'ad-duha' },
  { text: 'play duha', expectedId: 'ad-duha' },
  // NasfatIntent
  { text: 'play nasfat audio', expectedId: 'nasfat' },
  { text: 'start nasfat audio', expectedId: 'nasfat' },
  { text: 'start nasfat prayer', expectedId: 'nasfat' },
  { text: 'start nasfat', expectedId: 'nasfat' },
  { text: 'play nasfat', expectedId: 'nasfat' },
  // docs/index.html commands
  { text: 'Alexa, ask Life Dua to play morning dua', expectedId: 'morning-omar-hisham' },
  { text: 'Alexa, ask Life Dua to play evening dua', expectedId: 'evening-omar-hisham' },
  { text: 'Alexa, ask Life Dua to play suratul duha', expectedId: 'ad-duha' },
  { text: 'Alexa, ask Life Dua to play nasfat prayer', expectedId: 'nasfat' },
];
