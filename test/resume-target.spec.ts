import { resumeTarget } from '../src/domain/resume-target';

describe('resumeTarget', () => {
  it('current token and offset', () => {
    const t = resumeTarget({
      token: 'nasfat',
      offsetInMilliseconds: 125000,
      playerActivity: 'STOPPED',
    });
    expect(t?.dua.id).toBe('nasfat');
    expect(t?.offsetMs).toBe(125000);
  });

  it('legacy token maps to its entry', () => {
    const t = resumeTarget({
      token: 'morningDuaToken',
      offsetInMilliseconds: 90000,
      playerActivity: 'STOPPED',
    });
    expect(t?.dua.id).toBe('morning-omar-hisham');
    expect(t?.offsetMs).toBe(90000);
  });

  it('missing offset is 0', () => {
    expect(resumeTarget({ token: 'ad-duha', playerActivity: 'STOPPED' })?.offsetMs).toBe(0);
  });

  it('resume after FINISHED gives null', () => {
    expect(
      resumeTarget({ token: 'nasfat', offsetInMilliseconds: 0, playerActivity: 'FINISHED' }),
    ).toBeNull();
  });

  it('FINISHED with includeFinished returns the entry', () => {
    const t = resumeTarget(
      { token: 'nasfat', offsetInMilliseconds: 0, playerActivity: 'FINISHED' },
      { includeFinished: true },
    );
    expect(t?.dua.id).toBe('nasfat');
  });

  it('STOPPED and PAUSED resume', () => {
    expect(resumeTarget({ token: 'nasfat', playerActivity: 'STOPPED' })).not.toBeNull();
    expect(resumeTarget({ token: 'nasfat', playerActivity: 'PAUSED' })).not.toBeNull();
  });

  it('unknown token gives null', () => {
    expect(resumeTarget({ token: 'helloToken', playerActivity: 'STOPPED' })).toBeNull();
  });

  it('no state or no token gives null', () => {
    expect(resumeTarget(undefined)).toBeNull();
    expect(resumeTarget({ playerActivity: 'IDLE' })).toBeNull();
  });
});
