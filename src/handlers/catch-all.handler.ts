import { getRequestType, RequestHandler } from 'ask-sdk-core';
import { isSilentRequest } from '../domain/request-kind';
import { speech } from '../speech/speech';
import { promptOrEnd } from './prompt-or-end';

/** Registered last: anything no other handler claimed. */
export const catchAllHandler: RequestHandler = {
  canHandle: () => true,
  handle: (input) => {
    const type = getRequestType(input.requestEnvelope);
    const intent = (input.requestEnvelope.request as { intent?: { name?: string } }).intent?.name;
    console.warn(JSON.stringify({ event: 'unhandled-request', type, intent }));
    if (isSilentRequest(type)) return input.responseBuilder.getResponse();
    return promptOrEnd(input, speech.help(), speech.oneShotHint());
  },
};
