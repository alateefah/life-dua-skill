import { execSync } from 'child_process';
import { readFileSync } from 'fs';
import { join } from 'path';
import { launch } from './fixtures/requests';

const out = join(__dirname, '..', 'build', 'lambda');

describe('lambda bundle', () => {
  beforeAll(() => {
    execSync('yarn -s build', { cwd: join(__dirname, '..'), stdio: 'pipe' });
  }, 60_000);

  it('bundle exports a handler function that answers launch', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { handler } = require(join(out, 'index.js'));
    expect(typeof handler).toBe('function');
    const res = await new Promise<any>((resolve, reject) =>
      handler(launch(), {}, (err: unknown, r: unknown) => (err ? reject(err) : resolve(r))),
    );
    expect(JSON.stringify(res)).toContain('What would you like to play?');
  });

  it('writes a minimal package.json with no dependencies to install', () => {
    const pkg = JSON.parse(readFileSync(join(out, 'package.json'), 'utf8'));
    expect(pkg).toMatchObject({ name: 'life-dua-skill', main: 'index.js', private: true });
    expect(pkg.dependencies).toBeUndefined();
  });
});
