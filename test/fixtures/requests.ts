import { RequestEnvelope, ResponseEnvelope } from 'ask-sdk-model';
import { SKILL_ID } from '../../src/config';
import { AudioPlayerState } from '../../src/domain/resume-target.types';
import { createSkillBuilder } from '../../src/skill';

const base = (
  request: object,
  opts: {
    session?: boolean;
    newSession?: boolean;
    audioPlayer?: AudioPlayerState;
    applicationId?: string;
  } = {},
) =>
  ({
    version: '1.0',
    ...(opts.session === false
      ? {}
      : {
          session: {
            new: opts.newSession ?? true,
            sessionId: 'amzn1.echo-api.session.test',
            application: { applicationId: opts.applicationId ?? SKILL_ID },
            user: { userId: 'amzn1.ask.account.test' },
          },
        }),
    context: {
      System: {
        application: { applicationId: opts.applicationId ?? SKILL_ID },
        user: { userId: 'amzn1.ask.account.test' },
        device: { deviceId: 'device', supportedInterfaces: { AudioPlayer: {} } },
        apiEndpoint: 'https://api.amazonalexa.com',
      },
      ...(opts.audioPlayer ? { AudioPlayer: opts.audioPlayer } : {}),
    },
    request: { requestId: 'req', timestamp: '2026-12-28T00:00:00Z', locale: 'en-US', ...request },
  }) as unknown as RequestEnvelope;

export const launch = (opts: { applicationId?: string } = {}): RequestEnvelope =>
  base({ type: 'LaunchRequest' }, opts);

export const intent = (
  name: string,
  opts: {
    slotValue?: string;
    resolutionIds?: string[];
    newSession?: boolean;
    audioPlayer?: AudioPlayerState;
  } = {},
): RequestEnvelope => {
  const slots =
    opts.slotValue !== undefined || opts.resolutionIds
      ? {
          dua: {
            name: 'dua',
            value: opts.slotValue,
            confirmationStatus: 'NONE',
            resolutions: opts.resolutionIds
              ? {
                  resolutionsPerAuthority: [
                    {
                      authority: 'amzn1.er-authority.echo-sdk.test.DUA',
                      status: { code: 'ER_SUCCESS_MATCH' },
                      values: opts.resolutionIds.map((id) => ({ value: { name: id, id } })),
                    },
                  ],
                }
              : undefined,
          },
        }
      : {};
  return base(
    {
      type: 'IntentRequest',
      dialogState: 'COMPLETED',
      intent: { name, confirmationStatus: 'NONE', slots },
    },
    { newSession: opts.newSession, audioPlayer: opts.audioPlayer },
  );
};

export const audioPlayerEvent = (type: string, audioPlayer?: AudioPlayerState): RequestEnvelope =>
  base(
    {
      type,
      token: audioPlayer?.token,
      offsetInMilliseconds: audioPlayer?.offsetInMilliseconds ?? 0,
      error: { type: 'MEDIA_ERROR_UNKNOWN', message: 'test' },
    },
    { session: false, audioPlayer },
  );

export const playbackController = (type: string, audioPlayer?: AudioPlayerState): RequestEnvelope =>
  base({ type }, { session: false, audioPlayer });

export const systemException = (): RequestEnvelope =>
  base(
    {
      type: 'System.ExceptionEncountered',
      error: { type: 'INVALID_RESPONSE', message: 'test' },
      cause: { requestId: 'r' },
    },
    { session: false },
  );

export const sessionEnded = (reason = 'USER_INITIATED'): RequestEnvelope =>
  base({ type: 'SessionEndedRequest', reason }, { newSession: false });

export const invoke = (env: RequestEnvelope): Promise<ResponseEnvelope> =>
  createSkillBuilder().create().invoke(env);

/** Spoken text without the <speak> wrapper, or undefined. */
export const said = (r: ResponseEnvelope): string | undefined => {
  const s = r.response.outputSpeech as { ssml?: string } | undefined;
  return s?.ssml?.replace(/^<speak>|<\/speak>$/g, '');
};
