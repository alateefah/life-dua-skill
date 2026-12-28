import { RequestHandler } from 'ask-sdk-core';
import { resumeTarget } from '../domain/resume-target';
import { speech } from '../speech/speech';
import { playDua } from './play-response';
import { playerState } from './player-state';
import { promptOrEnd } from './prompt-or-end';
import { isIntent } from './request-matchers';

export const resumeHandler: RequestHandler = {
  canHandle: (input) => isIntent(input, 'AMAZON.ResumeIntent'),
  handle: (input) => {
    const target = resumeTarget(playerState(input));
    if (!target) return promptOrEnd(input, speech.help(), speech.oneShotHint());
    return playDua(input.responseBuilder, target.dua, target.offsetMs)
      .withShouldEndSession(true)
      .getResponse();
  },
};
