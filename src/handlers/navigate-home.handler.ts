import { RequestHandler } from 'ask-sdk-core';
import { isIntent } from './request-matchers';

export const navigateHomeHandler: RequestHandler = {
  canHandle: (input) => isIntent(input, 'AMAZON.NavigateHomeIntent'),
  handle: (input) => input.responseBuilder.getResponse(),
};
