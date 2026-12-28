import { RequestHandler } from 'ask-sdk-core';
import { speech } from '../speech/speech';
import { isIntent } from './request-matchers';

export const helpHandler: RequestHandler = {
  canHandle: (input) => isIntent(input, 'AMAZON.HelpIntent'),
  handle: (input) =>
    input.responseBuilder.speak(speech.help()).reprompt(speech.reprompt()).getResponse(),
};
