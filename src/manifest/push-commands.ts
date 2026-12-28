/**
 * The `ask smapi` calls that push the listing and voice model. Every call names the skill id
 * explicitly: `ask deploy` refuses Alexa-hosted skills and can create a new skill instead.
 */
export function pushCommands(skillId: string, dir: string, locales: readonly string[]): string[][] {
  const target = ['-s', skillId, '-g', 'development'];
  return [
    ['ask', 'smapi', 'update-skill-manifest', ...target, '--manifest', `file:${dir}/skill.json`],
    ...locales.map((locale) => [
      'ask',
      'smapi',
      'set-interaction-model',
      ...target,
      '-l',
      locale,
      '--interaction-model',
      `file:${dir}/interactionModels/custom/${locale}.json`,
    ]),
  ];
}
