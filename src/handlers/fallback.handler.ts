import { RequestHandler } from 'ask-sdk-core';
import { speech } from '../speech/speech';
import { promptOrEnd } from './prompt-or-end';
import { isIntent } from './request-matchers';

export const fallbackHandler: RequestHandler = {
  canHandle: (input) => isIntent(input, 'AMAZON.FallbackIntent'),
  handle: (input) => promptOrEnd(input, speech.fallback(), speech.fallbackOneShot()),
};
