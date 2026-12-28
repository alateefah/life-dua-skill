import { RequestHandler } from 'ask-sdk-core';
import { speech } from '../speech/speech';
import { isIntent } from './request-matchers';

export const stopCancelHandler: RequestHandler = {
  canHandle: (input) => isIntent(input, 'AMAZON.StopIntent', 'AMAZON.CancelIntent'),
  handle: (input) =>
    input.responseBuilder
      .speak(speech.goodbye())
      .addAudioPlayerStopDirective()
      .withShouldEndSession(true)
      .getResponse(),
};
