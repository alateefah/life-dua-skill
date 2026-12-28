import { RequestHandler } from 'ask-sdk-core';
import { isRequestType } from './request-matchers';

export const sessionEndedHandler: RequestHandler = {
  canHandle: (input) => isRequestType(input, 'SessionEndedRequest'),
  handle: (input) => {
    const request = input.requestEnvelope.request as { reason?: string };
    console.log(JSON.stringify({ event: 'session-ended', reason: request.reason }));
    return input.responseBuilder.getResponse();
  },
};
