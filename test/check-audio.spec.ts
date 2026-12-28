import { checkAudio } from '../src/audio/check-audio';

const ok = { status: 200, contentType: 'audio/mpeg' };

describe('checkAudio', () => {
  it('passes when every url is 200 audio', async () => {
    expect(await checkAudio(['a', 'b'], async () => ok)).toEqual([]);
  });

  it('fails when any catalog url is not audio', async () => {
    const problems = await checkAudio(['good', 'missing', 'page'], async (url) =>
      url === 'missing'
        ? { status: 403, contentType: 'application/xml' }
        : url === 'page'
          ? { status: 200, contentType: 'text/html' }
          : ok,
    );
    expect(problems).toHaveLength(2);
    expect(problems[0]).toContain('missing');
    expect(problems[0]).toContain('403');
    expect(problems[1]).toContain('page');
    expect(problems[1]).toContain('text/html');
  });

  it('reports every bad url, not just the first', async () => {
    const problems = await checkAudio(['x', 'y', 'z'], async () => ({
      status: 404,
      contentType: null,
    }));
    expect(problems).toHaveLength(3);
  });

  it('reports a network failure against the url', async () => {
    const problems = await checkAudio(['u'], async () => {
      throw new Error('boom');
    });
    expect(problems[0]).toContain('u');
    expect(problems[0]).toContain('boom');
  });
});
