import { buildRequestLog } from '../src/logging/request-log';
import { audioPlayerEvent, intent, invoke, launch, playbackController } from './fixtures/requests';

const player = {
  token: 'morning-omar-hisham',
  offsetInMilliseconds: 20000,
  playerActivity: 'STOPPED',
};

describe('buildRequestLog', () => {
  it('records the intent and the player state Alexa sent', () => {
    const log = buildRequestLog(intent('AMAZON.ResumeIntent', { audioPlayer: player as never }));
    expect(log).toMatchObject({
      event: 'request',
      type: 'IntentRequest',
      intent: 'AMAZON.ResumeIntent',
      locale: 'en-US',
      player: { token: 'morning-omar-hisham', activity: 'STOPPED', offsetMs: 20000 },
    });
  });

  it('records the offset carried by a PlaybackStopped event', () => {
    const log = buildRequestLog(audioPlayerEvent('AudioPlayer.PlaybackStopped', player as never));
    expect(log).toMatchObject({ type: 'AudioPlayer.PlaybackStopped', eventOffsetMs: 20000 });
  });

  it('works for requests with no intent and no player', () => {
    expect(buildRequestLog(launch())).toMatchObject({ type: 'LaunchRequest' });
    expect(
      buildRequestLog(playbackController('PlaybackController.PlayCommandIssued')),
    ).toMatchObject({
      type: 'PlaybackController.PlayCommandIssued',
    });
  });

  it('never includes user, device or session ids', () => {
    const text = JSON.stringify(
      buildRequestLog(intent('AMAZON.ResumeIntent', { audioPlayer: player as never })),
    );
    expect(text).not.toMatch(/amzn1\.ask\.(account|device)|echo-api\.session|apiAccessToken/);
  });
});

describe('request logging in the skill', () => {
  it('writes one request line per invocation', async () => {
    const spy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    await invoke(launch());
    const lines = spy.mock.calls
      .map((c) => String(c[0]))
      .filter((l) => l.includes('"event":"request"'));
    spy.mockRestore();
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0]).type).toBe('LaunchRequest');
  });
});
