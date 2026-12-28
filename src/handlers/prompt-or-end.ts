import { HandlerInput } from 'ask-sdk-core';
import { Response } from 'ask-sdk-model';
import { speech } from '../speech/speech';

/**
 * One-shot requests (routines, "ask life dua to …") get one sentence and the session ends,
 * so an unattended device never leaves the microphone open. Otherwise: speak and reprompt.
 */
export function promptOrEnd(input: HandlerInput, inSession: string, oneShot: string): Response {
  if (input.requestEnvelope.session?.new === true) {
    return input.responseBuilder.speak(oneShot).withShouldEndSession(true).getResponse();
  }
  return input.responseBuilder.speak(inSession).reprompt(speech.reprompt()).getResponse();
}
