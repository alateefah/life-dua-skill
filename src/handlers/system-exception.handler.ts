import { RequestHandler } from 'ask-sdk-core';
import { isRequestType } from './request-matchers';

/** Alexa reporting that a previous response of ours was rejected. */
export const systemExceptionHandler: RequestHandler = {
  canHandle: (input) => isRequestType(input, 'System.ExceptionEncountered'),
  handle: (input) => {
    const request = input.requestEnvelope.request as { error?: unknown; cause?: unknown };
    console.error(
      JSON.stringify({ event: 'system-exception', error: request.error, cause: request.cause }),
    );
    return input.responseBuilder.getResponse();
  },
};
