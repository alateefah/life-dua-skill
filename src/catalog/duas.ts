import { Dua } from './dua.types';

/**
 * The single source of truth. Order = spoken order in launch/help.
 * Adding a dua: add an entry, upload the MP3, run `yarn model`, run `yarn test`.
 */
export const DUAS: readonly Dua[] = [
  {
    id: 'morning-omar-hisham',
    title: 'morning dua',
    audioFile: 'morning-dua.mp3',
    phrases: ['morning dua', 'muslim morning prayer', 'morning adhkar'],
    legacyTokens: ['morningDuaToken'],
    legacyIntent: 'MorningDuaIntent',
  },
  {
    id: 'morning-mufti-menk',
    title: 'Mufti Menk morning dua',
    audioFile: 'mufti-menk-morning-dua.mp3',
    phrases: ['mufti menk morning dua', 'morning dua by mufti menk', 'mufti menk morning adhkar'],
    legacyTokens: [],
  },
  {
    id: 'evening-omar-hisham',
    title: 'evening dua',
    audioFile: 'evening-dua.mp3',
    phrases: ['evening dua', 'muslim evening prayer', 'evening adhkar'],
    legacyTokens: ['eveningDuaToken'],
    legacyIntent: 'EveningDuaIntent',
  },
  {
    id: 'evening-mufti-menk',
    title: 'Mufti Menk evening dua',
    audioFile: 'mufti-menk-evening-dua.mp3',
    phrases: ['mufti menk evening dua', 'evening dua by mufti menk', 'mufti menk evening adhkar'],
    legacyTokens: [],
  },
  {
    id: 'ad-duha',
    title: 'Suratul Duha',
    audioFile: 'ad-duha.mp3',
    phrases: ['suratul duha', 'ad duha', 'duha'],
    legacyTokens: ['adDuhaToken'],
    legacyIntent: 'AdDuhaIntent',
  },
  {
    id: 'nasfat',
    title: 'Nasfat prayer',
    audioFile: 'nasfat.mp3',
    phrases: ['nasfat prayer', 'nasfat', 'nasfat audio', 'nasfat prayer book'],
    legacyTokens: ['nasfatToken'],
    legacyIntent: 'NasfatIntent',
  },
];
