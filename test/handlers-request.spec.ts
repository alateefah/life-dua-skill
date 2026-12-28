import { ResponseEnvelope } from 'ask-sdk-model';
import { intent, invoke, launch, said } from './fixtures/requests';

const URL = 'https://my-dua-alexa-app-bucket.s3.us-east-1.amazonaws.com/';
const play = (r: ResponseEnvelope) => r.response.directives?.[0] as any;

describe('asking for something', () => {
  it('launch lists three and invites help', async () => {
    const r = await invoke(launch());
    expect(said(r)).toBe(
      'You can ask Life Dua to play morning dua, Mufti Menk morning dua, or evening dua, and more. Say help to hear them all. What would you like to play?',
    );
    expect(r.response.reprompt).toBeDefined();
    expect(r.response.shouldEndSession).toBe(false);
  });

  it('play morning dua plays Omar Hisham from 0', async () => {
    const r = await invoke(intent('PlayDuaIntent', { slotValue: 'morning dua' }));
    expect(said(r)).toBe('Playing morning dua.');
    expect(play(r)).toMatchObject({
      type: 'AudioPlayer.Play',
      playBehavior: 'REPLACE_ALL',
      audioItem: {
        stream: {
          url: `${URL}morning-dua.mp3`,
          token: 'morning-omar-hisham',
          offsetInMilliseconds: 0,
        },
      },
    });
    expect(r.response.shouldEndSession).toBe(true);
  });

  it('slot-only DuaOnlyIntent plays like PlayDuaIntent', async () => {
    const r = await invoke(intent('DuaOnlyIntent', { slotValue: 'nasfat prayer' }));
    expect(said(r)).toBe('Playing Nasfat prayer.');
    expect(play(r).audioItem.stream.url).toBe(`${URL}nasfat.mp3`);
  });

  it('play mufti menk evening dua via resolution id', async () => {
    const r = await invoke(
      intent('PlayDuaIntent', { slotValue: 'menk evening', resolutionIds: ['evening-mufti-menk'] }),
    );
    expect(said(r)).toBe('Playing Mufti Menk evening dua.');
    expect(play(r).audioItem.stream.url).toBe(`${URL}mufti-menk-evening-dua.mp3`);
  });

  it('empty slot in session behaves like launch', async () => {
    const r = await invoke(intent('PlayDuaIntent', { newSession: false }));
    expect(said(r)).toMatch(/^You can ask Life Dua to play/);
    expect(r.response.shouldEndSession).toBe(false);
  });

  it('empty slot one-shot ends session', async () => {
    const r = await invoke(intent('PlayDuaIntent', { newSession: true }));
    expect(said(r)).toBe('Open Life Dua and say help to hear what I can play.');
    expect(r.response.reprompt).toBeUndefined();
    expect(r.response.shouldEndSession).toBe(true);
  });

  it('no-match one-shot ends session', async () => {
    const r = await invoke(intent('PlayDuaIntent', { slotValue: 'morning du', newSession: true }));
    expect(said(r)).toBe(
      "I don't have that one. Open Life Dua and say help to hear what I can play.",
    );
    expect(r.response.reprompt).toBeUndefined();
    expect(r.response.directives).toBeUndefined();
    expect(r.response.shouldEndSession).toBe(true);
  });

  it('no-match in session reprompts', async () => {
    const r = await invoke(
      intent('PlayDuaIntent', { slotValue: 'ayatul kursi', newSession: false }),
    );
    expect(said(r)).toBe(
      "I don't have that one yet. You can say morning dua, Mufti Menk morning dua, or evening dua, and more. Say help to hear them all.",
    );
    expect(r.response.reprompt).toBeDefined();
    expect(r.response.shouldEndSession).toBe(false);
  });

  it.each([
    ['MorningDuaIntent', 'morning-dua.mp3'],
    ['EveningDuaIntent', 'evening-dua.mp3'],
    ['AdDuhaIntent', 'ad-duha.mp3'],
    ['NasfatIntent', 'nasfat.mp3'],
  ])('legacy %s still plays %s', async (name, file) => {
    const r = await invoke(intent(name));
    expect(play(r).audioItem.stream.url).toBe(URL + file);
  });

  it('help lists all six titles', async () => {
    const r = await invoke(intent('AMAZON.HelpIntent'));
    expect(said(r)).toBe(
      'You can ask Life Dua to play morning dua, Mufti Menk morning dua, evening dua, Mufti Menk evening dua, Suratul Duha, or Nasfat prayer. What would you like to play?',
    );
    expect(r.response.shouldEndSession).toBe(false);
  });

  it('fallback in session prefixes "I didn\'t catch that."', async () => {
    const r = await invoke(intent('AMAZON.FallbackIntent', { newSession: false }));
    expect(said(r)).toMatch(/^I didn't catch that\. You can ask Life Dua to play/);
    expect(r.response.shouldEndSession).toBe(false);
  });

  it('fallback one-shot ends session', async () => {
    const r = await invoke(intent('AMAZON.FallbackIntent', { newSession: true }));
    expect(said(r)).toBe(
      "I didn't catch that. Open Life Dua and say help to hear what I can play.",
    );
    expect(r.response.shouldEndSession).toBe(true);
  });

  it.each(['AMAZON.StopIntent', 'AMAZON.CancelIntent'])(
    '%s says Masalam and stops audio',
    async (name) => {
      const r = await invoke(intent(name));
      expect(said(r)).toBe('Masalam!');
      expect(play(r).type).toBe('AudioPlayer.Stop');
      expect(r.response.shouldEndSession).toBe(true);
    },
  );

  it('pause stops audio silently', async () => {
    const r = await invoke(intent('AMAZON.PauseIntent'));
    expect(said(r)).toBeUndefined();
    expect(play(r).type).toBe('AudioPlayer.Stop');
    expect(r.response.shouldEndSession).toBe(true);
  });
});
