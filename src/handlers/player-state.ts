import { HandlerInput } from 'ask-sdk-core';
import { AudioPlayerState } from '../domain/resume-target.types';

/** The player state Alexa sends with every request (absent on devices without audio). */
export function playerState(input: HandlerInput): AudioPlayerState | undefined {
  return input.requestEnvelope.context?.AudioPlayer as AudioPlayerState | undefined;
}
