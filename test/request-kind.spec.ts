import { isSilentRequest } from '../src/domain/request-kind';

describe('isSilentRequest', () => {
  it.each([
    'AudioPlayer.PlaybackStarted',
    'PlaybackController.PlayCommandIssued',
    'System.ExceptionEncountered',
    'SessionEndedRequest',
  ])('%s is silent', (t) => expect(isSilentRequest(t)).toBe(true));

  it.each(['IntentRequest', 'LaunchRequest'])('%s may speak', (t) =>
    expect(isSilentRequest(t)).toBe(false),
  );
});
