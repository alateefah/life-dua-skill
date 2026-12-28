import { RequestHandler } from 'ask-sdk-core';
import { speech } from '../speech/speech';
import { isRequestType } from './request-matchers';

export const launchHandler: RequestHandler = {
  canHandle: (input) => isRequestType(input, 'LaunchRequest'),
  handle: (input) =>
    input.responseBuilder.speak(speech.launch()).reprompt(speech.reprompt()).getResponse(),
};
