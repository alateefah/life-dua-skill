/** Lower-case, drop possessives/apostrophes, punctuation to spaces, collapse, drop a leading "the". */
export function normalisePhrase(text: string): string {
  return text
    .toLowerCase()
    .replace(/['’]s\b/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^the /, '');
}
