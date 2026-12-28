import { execSync } from 'child_process';
import { readFileSync } from 'fs';
import { join } from 'path';
import { launch } from './fixtures/requests';

const out = join(__dirname, '..', 'build', 'lambda');

describe('lambda bundle', () => {
  beforeAll(() => {
    execSync('yarn -s build', { cwd: join(__dirname, '..'), stdio: 'pipe' });
  }, 60_000);

  it('bundle exports an async handler (Node 24 has no callback handlers) that answers launch', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { handler } = require(join(out, 'index.js'));
    expect(typeof handler).toBe('function');
    // Node 24 Lambda rejects handlers that take a callback (3 declared arguments).
    expect(handler.length).toBeLessThan(3);
    const res = await handler(launch(), {});
    expect(JSON.stringify(res)).toContain('What would you like to play?');
  });

  it('writes a minimal package.json with no dependencies to install', () => {
    const pkg = JSON.parse(readFileSync(join(out, 'package.json'), 'utf8'));
    expect(pkg).toMatchObject({ name: 'life-dua-skill', main: 'index.js', private: true });
    expect(pkg.dependencies).toBeUndefined();
  });
});
