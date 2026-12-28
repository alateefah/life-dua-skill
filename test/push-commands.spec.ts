import { SKILL_ID } from '../src/config';
import { LOCALES } from '../src/model/build-interaction-model';
import { pushCommands } from '../src/manifest/push-commands';

const cmds = pushCommands(SKILL_ID, 'build/skill-package', LOCALES);

describe('pushCommands', () => {
  it('push commands always name the existing skill id', () => {
    expect(cmds.length).toBeGreaterThan(0);
    for (const argv of cmds) {
      expect(argv.slice(0, 2)).toEqual(['ask', 'smapi']);
      expect(argv[argv.indexOf('-s') + 1]).toBe(SKILL_ID);
      expect(argv[argv.indexOf('-g') + 1]).toBe('development');
    }
  });

  it('never uses ask deploy', () => {
    for (const argv of cmds) expect(argv).not.toContain('deploy');
  });

  it('one interaction-model push per locale, after the manifest', () => {
    expect(cmds[0][2]).toBe('update-skill-manifest');
    expect(cmds[0]).toContain('file:build/skill-package/skill.json');
    const rest = cmds.slice(1);
    expect(rest.map((a) => a[2])).toEqual(LOCALES.map(() => 'set-interaction-model'));
    expect(rest.map((a) => a[a.indexOf('-l') + 1])).toEqual([...LOCALES]);
    for (const a of rest) {
      const loc = a[a.indexOf('-l') + 1];
      expect(a[a.indexOf('--interaction-model') + 1]).toBe(
        `file:build/skill-package/interactionModels/custom/${loc}.json`,
      );
    }
  });
});
