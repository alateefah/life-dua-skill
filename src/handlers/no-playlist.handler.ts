import { RequestHandler } from 'ask-sdk-core';
import { speech } from '../speech/speech';
import { isIntent } from './request-matchers';

export const noPlaylistHandler: RequestHandler = {
  canHandle: (input) => isIntent(input, 'AMAZON.NextIntent', 'AMAZON.PreviousIntent'),
  handle: (input) =>
    input.responseBuilder.speak(speech.noPlaylist()).withShouldEndSession(true).getResponse(),
};
