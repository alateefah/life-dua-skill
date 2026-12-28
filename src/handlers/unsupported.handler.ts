import { RequestHandler } from 'ask-sdk-core';
import { speech } from '../speech/speech';
import { isIntent } from './request-matchers';

export const unsupportedHandler: RequestHandler = {
  canHandle: (input) =>
    isIntent(
      input,
      'AMAZON.LoopOnIntent',
      'AMAZON.LoopOffIntent',
      'AMAZON.ShuffleOnIntent',
      'AMAZON.ShuffleOffIntent',
    ),
  handle: (input) =>
    input.responseBuilder.speak(speech.unsupported()).withShouldEndSession(true).getResponse(),
};
