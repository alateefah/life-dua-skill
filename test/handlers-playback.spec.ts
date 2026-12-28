import { ResponseEnvelope } from 'ask-sdk-model';
import * as catalog from '../src/catalog/catalog';
import {
  audioPlayerEvent,
  intent,
  invoke,
  playbackController,
  said,
  sessionEnded,
  systemException,
} from './fixtures/requests';

const URL = 'https://my-dua-alexa-app-bucket.s3.us-east-1.amazonaws.com/';
const directive = (r: ResponseEnvelope) => r.response.directives?.[0] as any;
const silent = (r: ResponseEnvelope) => {
  expect(r.response.outputSpeech).toBeUndefined();
  expect(r.response.reprompt).toBeUndefined();
  expect(r.response.card).toBeUndefined();
};

afterEach(() => jest.restoreAllMocks());

describe('playback intents', () => {
  it('resume continues at offset', async () => {
    const r = await invoke(
      intent('AMAZON.ResumeIntent', {
        audioPlayer: { token: 'nasfat', offsetInMilliseconds: 125000, playerActivity: 'STOPPED' },
      }),
    );
    silent(r);
    expect(directive(r)).toMatchObject({
      type: 'AudioPlayer.Play',
      audioItem: {
        stream: { url: `${URL}nasfat.mp3`, token: 'nasfat', offsetInMilliseconds: 125000 },
      },
    });
  });

  it('resume with legacy token', async () => {
    const r = await invoke(
      intent('AMAZON.ResumeIntent', {
        audioPlayer: {
          token: 'morningDuaToken',
          offsetInMilliseconds: 90000,
          playerActivity: 'STOPPED',
        },
      }),
    );
    expect(directive(r).audioItem.stream).toMatchObject({
      url: `${URL}morning-dua.mp3`,
      token: 'morning-omar-hisham',
      offsetInMilliseconds: 90000,
    });
  });

  it('resume after FINISHED gives help', async () => {
    const r = await invoke(
      intent('AMAZON.ResumeIntent', {
        newSession: false,
        audioPlayer: { token: 'nasfat', playerActivity: 'FINISHED' },
      }),
    );
    expect(said(r)).toMatch(/^You can ask Life Dua to play/);
    expect(r.response.directives).toBeUndefined();
  });

  it('resume with no AudioPlayer context gives help', async () => {
    const r = await invoke(intent('AMAZON.ResumeIntent', { newSession: false }));
    expect(said(r)).toMatch(/^You can ask Life Dua to play/);
    expect(r.response.shouldEndSession).toBe(false);
  });

  it('resume with nothing to resume one-shot ends session', async () => {
    const r = await invoke(intent('AMAZON.ResumeIntent', { newSession: true }));
    expect(said(r)).toBe('Open Life Dua and say help to hear what I can play.');
    expect(r.response.shouldEndSession).toBe(true);
  });

  it.each(['AMAZON.RepeatIntent', 'AMAZON.StartOverIntent'])('%s restarts from 0', async (name) => {
    const r = await invoke(
      intent(name, {
        audioPlayer: { token: 'ad-duha', offsetInMilliseconds: 40000, playerActivity: 'STOPPED' },
      }),
    );
    expect(directive(r).audioItem.stream).toMatchObject({
      url: `${URL}ad-duha.mp3`,
      token: 'ad-duha',
      offsetInMilliseconds: 0,
    });
  });

  it('repeat right after FINISHED replays from 0', async () => {
    const r = await invoke(
      intent('AMAZON.RepeatIntent', {
        audioPlayer: {
          token: 'eveningDuaToken',
          offsetInMilliseconds: 0,
          playerActivity: 'FINISHED',
        },
      }),
    );
    expect(directive(r).audioItem.stream).toMatchObject({
      token: 'evening-omar-hisham',
      offsetInMilliseconds: 0,
    });
  });

  it.each(['AMAZON.NextIntent', 'AMAZON.PreviousIntent'])(
    '%s explains, ends session, no directive',
    async (name) => {
      const r = await invoke(intent(name));
      expect(said(r)).toBe('Each recording plays on its own. Say the name of the one you want.');
      expect(r.response.directives).toBeUndefined();
      expect(r.response.shouldEndSession).toBe(true);
    },
  );

  it.each([
    'AMAZON.LoopOnIntent',
    'AMAZON.LoopOffIntent',
    'AMAZON.ShuffleOnIntent',
    'AMAZON.ShuffleOffIntent',
  ])('%s says unsupported', async (name) => {
    const r = await invoke(intent(name));
    expect(said(r)).toBe("That isn't supported.");
    expect(r.response.shouldEndSession).toBe(true);
  });

  it('navigate home is empty', async () => {
    const r = await invoke(intent('AMAZON.NavigateHomeIntent'));
    silent(r);
    expect(r.response.directives).toBeUndefined();
  });
});

describe('control words captured by the dua slot', () => {
  it('"start over" heard as dua=over restarts the recording', async () => {
    const r = await invoke(
      intent('PlayDuaIntent', {
        slotValue: 'over',
        audioPlayer: { token: 'nasfat', offsetInMilliseconds: 40000, playerActivity: 'STOPPED' },
      }),
    );
    expect(directive(r).audioItem.stream).toMatchObject({
      token: 'nasfat',
      offsetInMilliseconds: 0,
    });
  });

  it('"resume" heard as a slot-only dua resumes at the offset', async () => {
    const r = await invoke(
      intent('DuaOnlyIntent', {
        slotValue: 'resume',
        audioPlayer: { token: 'ad-duha', offsetInMilliseconds: 7000, playerActivity: 'STOPPED' },
      }),
    );
    expect(directive(r).audioItem.stream).toMatchObject({
      token: 'ad-duha',
      offsetInMilliseconds: 7000,
    });
  });

  it('"pause" heard as a dua stops silently', async () => {
    const r = await invoke(intent('DuaOnlyIntent', { slotValue: 'pause' }));
    expect(said(r)).toBeUndefined();
    expect(directive(r).type).toBe('AudioPlayer.Stop');
  });

  it('"stop" heard as a dua says Masalam and stops', async () => {
    const r = await invoke(intent('DuaOnlyIntent', { slotValue: 'stop' }));
    expect(said(r)).toBe('Masalam!');
    expect(directive(r).type).toBe('AudioPlayer.Stop');
  });
});

describe('device buttons and events', () => {
  it('play button response carries no shouldEndSession', async () => {
    const r = await invoke(
      playbackController('PlaybackController.PlayCommandIssued', {
        token: 'nasfat',
        offsetInMilliseconds: 5000,
        playerActivity: 'STOPPED',
      }),
    );
    expect(r.response).not.toHaveProperty('shouldEndSession');
  });

  it.each([
    'PlaybackController.PauseCommandIssued',
    'PlaybackController.NextCommandIssued',
    'AudioPlayer.PlaybackStarted',
  ])('%s response carries no shouldEndSession', async (t) => {
    const env = t.startsWith('Audio')
      ? audioPlayerEvent(t, { token: 'nasfat' })
      : playbackController(t, { token: 'nasfat' });
    expect((await invoke(env)).response).not.toHaveProperty('shouldEndSession');
  });

  it('play button resumes silently', async () => {
    const r = await invoke(
      playbackController('PlaybackController.PlayCommandIssued', {
        token: 'nasfat',
        offsetInMilliseconds: 5000,
        playerActivity: 'STOPPED',
      }),
    );
    silent(r);
    expect(directive(r).audioItem.stream).toMatchObject({
      token: 'nasfat',
      offsetInMilliseconds: 5000,
    });
  });

  it('play button with nothing to resume is empty', async () => {
    const r = await invoke(playbackController('PlaybackController.PlayCommandIssued'));
    silent(r);
    expect(r.response.directives).toBeUndefined();
  });

  it('pause button stops', async () => {
    const r = await invoke(
      playbackController('PlaybackController.PauseCommandIssued', { token: 'nasfat' }),
    );
    silent(r);
    expect(directive(r).type).toBe('AudioPlayer.Stop');
  });

  it.each(['PlaybackController.NextCommandIssued', 'PlaybackController.PreviousCommandIssued'])(
    '%s is empty',
    async (t) => {
      const r = await invoke(playbackController(t, { token: 'nasfat' }));
      silent(r);
      expect(r.response.directives).toBeUndefined();
    },
  );

  it.each([
    'AudioPlayer.PlaybackStarted',
    'AudioPlayer.PlaybackFinished',
    'AudioPlayer.PlaybackStopped',
    'AudioPlayer.PlaybackNearlyFinished',
    'AudioPlayer.PlaybackFailed',
  ])('%s returns no speech', async (t) => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const r = await invoke(audioPlayerEvent(t, { token: 'nasfat', offsetInMilliseconds: 1 }));
    silent(r);
    expect(r.response.directives).toBeUndefined();
  });

  it('playback failure is logged with the token', async () => {
    const err = jest.spyOn(console, 'error').mockImplementation(() => {});
    await invoke(audioPlayerEvent('AudioPlayer.PlaybackFailed', { token: 'nasfat' }));
    expect(err.mock.calls.flat().join(' ')).toContain('nasfat');
  });

  it('system exception is silent and logged', async () => {
    const err = jest.spyOn(console, 'error').mockImplementation(() => {});
    const r = await invoke(systemException());
    silent(r);
    expect(err).toHaveBeenCalled();
  });

  it('session ended is silent', async () => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    silent(await invoke(sessionEnded()));
  });
});

describe('catch-all and errors', () => {
  it('unknown intent hits catch-all with help', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const r = await invoke(intent('HelloWorldIntent', { newSession: false }));
    expect(said(r)).toMatch(/^You can ask Life Dua to play/);
  });

  it('unknown AudioPlayer-ish type is silent', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    silent(await invoke(audioPlayerEvent('AudioPlayer.SomethingNew')));
  });

  it('error on PlaybackController is silent', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(catalog, 'findByToken').mockImplementation(() => {
      throw new Error('boom');
    });
    silent(
      await invoke(playbackController('PlaybackController.PlayCommandIssued', { token: 'nasfat' })),
    );
  });

  it('error on SessionEndedRequest is silent', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'log').mockImplementation(() => {
      throw new Error('boom');
    });
    silent(await invoke(sessionEnded()));
  });

  it('error on IntentRequest apologises', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(catalog, 'findByToken').mockImplementation(() => {
      throw new Error('boom');
    });
    const r = await invoke(intent('AMAZON.ResumeIntent', { audioPlayer: { token: 'nasfat' } }));
    expect(said(r)).toBe('Sorry, something went wrong. Please try again.');
  });
});
