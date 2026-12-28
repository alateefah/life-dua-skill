import { ErrorHandler, getRequestType } from 'ask-sdk-core';
import { isSilentRequest } from '../domain/request-kind';
import { speech } from '../speech/speech';

export const errorHandler: ErrorHandler = {
  canHandle: () => true,
  handle: (input, error) => {
    const type = getRequestType(input.requestEnvelope);
    console.error(
      JSON.stringify({ event: 'handler-error', type, message: error.message, stack: error.stack }),
    );
    if (isSilentRequest(type)) return input.responseBuilder.getResponse();
    return input.responseBuilder.speak(speech.error()).withShouldEndSession(true).getResponse();
  },
};
