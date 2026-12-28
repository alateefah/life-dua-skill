import { RequestHandler } from 'ask-sdk-core';
import { resumeTarget } from '../domain/resume-target';
import { speech } from '../speech/speech';
import { playDua } from './play-response';
import { playerState } from './player-state';
import { promptOrEnd } from './prompt-or-end';
import { isIntent } from './request-matchers';

/** Repeat / start over: the current (or just finished) recording, from the beginning. */
export const startOverHandler: RequestHandler = {
  canHandle: (input) => isIntent(input, 'AMAZON.StartOverIntent', 'AMAZON.RepeatIntent'),
  handle: (input) => {
    const target = resumeTarget(playerState(input), { includeFinished: true });
    if (!target) return promptOrEnd(input, speech.help(), speech.oneShotHint());
    return playDua(input.responseBuilder, target.dua, 0).withShouldEndSession(true).getResponse();
  },
};
