import { getIntentName, getRequestType, RequestHandler } from 'ask-sdk-core';
import { findByLegacyIntent } from '../catalog/catalog';
import { speech } from '../speech/speech';
import { playDua } from './play-response';

/** Pre-catalog intents (MorningDuaIntent, …): keeps the new code working with the old voice model. */
export const legacyIntentHandler: RequestHandler = {
  canHandle: (input) =>
    getRequestType(input.requestEnvelope) === 'IntentRequest' &&
    findByLegacyIntent(getIntentName(input.requestEnvelope)) !== undefined,
  handle: (input) => {
    const dua = findByLegacyIntent(getIntentName(input.requestEnvelope))!;
    return playDua(input.responseBuilder.speak(speech.playing(dua.title)), dua, 0)
      .withShouldEndSession(true)
      .getResponse();
  },
};
