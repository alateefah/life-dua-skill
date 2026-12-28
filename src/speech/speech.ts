import { DUAS } from '../catalog/duas';

/** "a", "a or b", "a, b, or c" */
export function list(items: readonly string[]): string {
  if (items.length <= 1) return items.join('');
  if (items.length === 2) return `${items[0]} or ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, or ${items[items.length - 1]}`;
}

const titles = () => DUAS.map((d) => d.title);
const first3 = () => list(titles().slice(0, 3));

export const speech = {
  launch: () =>
    `You can ask Life Dua to play ${first3()}, and more. Say help to hear them all. What would you like to play?`,
  help: () => `You can ask Life Dua to play ${list(titles())}. What would you like to play?`,
  playing: (title: string) => `Playing ${title}.`,
  oneShotHint: () => 'Open Life Dua and say help to hear what I can play.',
  noMatchOneShot: () => `I don't have that one. ${speech.oneShotHint()}`,
  noMatchInSession: () =>
    `I don't have that one yet. You can say ${first3()}, and more. Say help to hear them all.`,
  fallback: () => `I didn't catch that. ${speech.help()}`,
  fallbackOneShot: () => `I didn't catch that. ${speech.oneShotHint()}`,
  goodbye: () => 'Masalam!',
  noPlaylist: () => 'Each recording plays on its own. Say the name of the one you want.',
  unsupported: () => "That isn't supported.",
  error: () => 'Sorry, something went wrong. Please try again.',
  reprompt: () => 'What would you like to play?',
};
