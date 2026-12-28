import { readFileSync } from 'fs';
import { join } from 'path';
import { parse } from 'yaml';

const load = (name: string) =>
  parse(readFileSync(join(__dirname, '..', '.github', 'workflows', name), 'utf8'));
const raw = (name: string) =>
  readFileSync(join(__dirname, '..', '.github', 'workflows', name), 'utf8');

const deploy = load('deploy.yml');
const job = deploy.jobs.deploy;
const steps: {
  name?: string;
  if?: string;
  run?: string;
  uses?: string;
  with?: object;
  env?: object;
}[] = job.steps;
const indexOf = (re: RegExp) => steps.findIndex((s) => re.test(`${s.name ?? ''}\n${s.run ?? ''}`));
const text = (s: (typeof steps)[number]) => `${s.name ?? ''}\n${s.run ?? ''}`;

describe('deploy workflow', () => {
  it('deploy workflow is serialised', () => {
    expect(deploy.concurrency).toEqual({ group: 'life-dua-deploy', 'cancel-in-progress': false });
  });

  it('triggers on push to main and manual dispatch with a version input', () => {
    expect(deploy.on.push.branches).toEqual(['main']);
    expect(deploy.on.workflow_dispatch.inputs.version).toBeDefined();
  });

  it('deploy runs only in production with OIDC', () => {
    expect(job.environment).toBe('production');
    expect(deploy.permissions['id-token']).toBe('write');
    const cred = steps.find((s) => s.uses?.startsWith('aws-actions/configure-aws-credentials'));
    expect(cred?.with).toMatchObject({
      'role-to-assume': '${{ vars.AWS_DEPLOY_ROLE_ARN }}',
      'aws-region': 'us-east-1',
    });
    expect(raw('deploy.yml')).not.toMatch(/AWS_ACCESS_KEY|AWS_SECRET|secrets\./);
  });

  it('deploy sets up node 24 with yarn cache', () => {
    const node = steps.find((s) => s.uses?.startsWith('actions/setup-node'));
    expect(node?.with).toMatchObject({ 'node-version': 24, cache: 'yarn' });
  });

  it('audio check runs before upload', () => {
    expect(indexOf(/yarn check-audio/)).toBeGreaterThan(-1);
    expect(indexOf(/yarn check-audio/)).toBeLessThan(indexOf(/update-function-code/));
  });

  it('tests run before upload', () => {
    expect(indexOf(/yarn test/)).toBeLessThan(indexOf(/update-function-code/));
    expect(indexOf(/yarn typecheck/)).toBeLessThan(indexOf(/update-function-code/));
  });

  it('publishes with the uploaded code hash', () => {
    expect(steps.some((s) => /publish-version[\s\S]*--code-sha256/.test(s.run ?? ''))).toBe(true);
  });

  it('alias moves only after both smoke checks', () => {
    const smokeLaunch = indexOf(/smoke-check\.mjs launch/);
    const smokePlay = indexOf(/smoke-check\.mjs play/);
    const move = steps.findIndex(
      (s) => /update-alias/.test(s.run ?? '') && /NEW/.test(s.run ?? ''),
    );
    expect(smokeLaunch).toBeGreaterThan(-1);
    expect(smokePlay).toBeGreaterThan(-1);
    expect(move).toBeGreaterThan(Math.max(smokeLaunch, smokePlay));
  });

  it('rollback refuses a non-numbered version and smoke-tests before moving the alias', () => {
    const rollback = steps.filter((s) => s.if?.includes("inputs.version != ''"));
    expect(rollback.length).toBeGreaterThan(0);
    // the input reaches shell code only through env, never inline
    for (const s of steps) expect(s.run ?? '').not.toContain('inputs.version');
    const r = rollback.map((s) => s.run ?? '').join('\n');
    expect(r).toContain('^[1-9][0-9]*$');
    const validate = rollback.findIndex((s) => (s.run ?? '').includes('^[1-9][0-9]*$'));
    const smoke = rollback.findIndex((s) => /smoke-check\.mjs valid/.test(s.run ?? ''));
    const move = rollback.findIndex((s) => /update-alias/.test(s.run ?? ''));
    expect(validate).toBeGreaterThanOrEqual(0);
    expect(smoke).toBeGreaterThan(validate);
    expect(move).toBeGreaterThan(smoke);
    expect(rollback.every((s) => text(s).length > 0)).toBe(true);
  });

  it('rollback does not depend on the current commit copy or audio url', () => {
    const r = steps
      .filter((s) => s.if?.includes("inputs.version != ''"))
      .map((s) => s.run ?? '')
      .join('\n');
    expect(r).not.toMatch(/smoke-check\.mjs (launch|play)/);
  });

  it('deploy waits for the new version to be active before invoking it', () => {
    const wait = steps.findIndex((s) => /function-active-v2[\s\S]*--qualifier/.test(s.run ?? ''));
    expect(wait).toBeGreaterThan(-1);
    expect(wait).toBeLessThan(indexOf(/smoke-check\.mjs launch/));
  });

  it('deploy-only steps are skipped on a rollback', () => {
    for (const re of [/yarn build/, /update-function-code/, /publish-version/]) {
      const s = steps[indexOf(re)];
      expect(s.if).toContain("inputs.version == ''");
    }
  });
});

describe('ci workflow', () => {
  it('ci runs infra checks', () => {
    const ci = load('ci.yml');
    const run = ci.jobs.infra.steps.map((s: { run?: string }) => s.run ?? '').join('\n');
    expect(run).toContain('bash infra/scripts/check.sh');
  });
});
