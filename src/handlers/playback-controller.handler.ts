import { getRequestType, RequestHandler } from 'ask-sdk-core';
import { resumeTarget } from '../domain/resume-target';
import { playDua } from './play-response';
import { playerState } from './player-state';

/** Hardware / on-screen buttons. Directives only: speech is not allowed here. */
export const playbackControllerHandler: RequestHandler = {
  canHandle: (input) => getRequestType(input.requestEnvelope).startsWith('PlaybackController.'),
  handle: (input) => {
    const rb = input.responseBuilder;
    switch (getRequestType(input.requestEnvelope)) {
      case 'PlaybackController.PlayCommandIssued': {
        const target = resumeTarget(playerState(input));
        return target ? playDua(rb, target.dua, target.offsetMs).getResponse() : rb.getResponse();
      }
      case 'PlaybackController.PauseCommandIssued':
        return rb.addAudioPlayerStopDirective().getResponse();
      default:
        return rb.getResponse();
    }
  },
};
