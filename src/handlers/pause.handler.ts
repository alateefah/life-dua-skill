import { RequestHandler } from 'ask-sdk-core';
import { isIntent } from './request-matchers';

export const pauseHandler: RequestHandler = {
  canHandle: (input) => isIntent(input, 'AMAZON.PauseIntent'),
  handle: (input) =>
    input.responseBuilder.addAudioPlayerStopDirective().withShouldEndSession(true).getResponse(),
};
