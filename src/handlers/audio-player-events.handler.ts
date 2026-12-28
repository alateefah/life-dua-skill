import { getRequestType, RequestHandler } from 'ask-sdk-core';
import { isRequestType } from './request-matchers';

const EVENTS = [
  'AudioPlayer.PlaybackStarted',
  'AudioPlayer.PlaybackFinished',
  'AudioPlayer.PlaybackStopped',
  'AudioPlayer.PlaybackNearlyFinished',
  'AudioPlayer.PlaybackFailed',
];

/** Playback progress notifications: acknowledge with an empty response. */
export const audioPlayerEventsHandler: RequestHandler = {
  canHandle: (input) => isRequestType(input, ...EVENTS),
  handle: (input) => {
    if (getRequestType(input.requestEnvelope) === 'AudioPlayer.PlaybackFailed') {
      const request = input.requestEnvelope.request as { token?: string; error?: unknown };
      console.error(
        JSON.stringify({ event: 'playback-failed', token: request.token, error: request.error }),
      );
    }
    return input.responseBuilder.getResponse();
  },
};
