import { RequestInterceptor } from 'ask-sdk-core';
import { RequestEnvelope } from 'ask-sdk-model';

export interface RequestLog {
  event: 'request';
  type: string;
  intent?: string;
  locale?: string;
  player?: { token?: string; activity?: string; offsetMs?: number };
  /** Position carried by an AudioPlayer event (PlaybackStopped reports where it stopped). */
  eventOffsetMs?: number;
}

/** What Alexa sent, for debugging playback. Deliberately leaves out user, device and session ids. */
export function buildRequestLog(env: RequestEnvelope): RequestLog {
  const request = env.request as {
    type: string;
    locale?: string;
    intent?: { name?: string };
    offsetInMilliseconds?: number;
  };
  const player = env.context?.AudioPlayer;
  return {
    event: 'request',
    type: request.type,
    ...(request.intent?.name ? { intent: request.intent.name } : {}),
    locale: request.locale,
    ...(player
      ? {
          player: {
            token: player.token,
            activity: player.playerActivity,
            offsetMs: player.offsetInMilliseconds,
          },
        }
      : {}),
    ...(request.offsetInMilliseconds !== undefined
      ? { eventOffsetMs: request.offsetInMilliseconds }
      : {}),
  };
}

export const requestLogInterceptor: RequestInterceptor = {
  process: (input) => {
    console.log(JSON.stringify(buildRequestLog(input.requestEnvelope)));
  },
};
