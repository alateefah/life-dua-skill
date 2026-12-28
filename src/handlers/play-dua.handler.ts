import { RequestHandler } from 'ask-sdk-core';
import { ControlCommand, controlCommand } from '../domain/control-command';
import { resolveDua } from '../domain/resolve-dua';
import { speech } from '../speech/speech';
import { playDua } from './play-response';
import { promptOrEnd } from './prompt-or-end';
import { isIntent } from './request-matchers';
import { pauseHandler } from './pause.handler';
import { resumeHandler } from './resume.handler';
import { slotInputFrom } from './slot-input';
import { startOverHandler } from './start-over.handler';
import { stopCancelHandler } from './stop-cancel.handler';

const CONTROL_HANDLERS: Record<ControlCommand, RequestHandler> = {
  'start-over': startOverHandler,
  resume: resumeHandler,
  pause: pauseHandler,
  stop: stopCancelHandler,
};

export const playDuaHandler: RequestHandler = {
  canHandle: (input) => isIntent(input, 'PlayDuaIntent', 'DuaOnlyIntent'),
  handle: (input) => {
    const result = resolveDua(slotInputFrom(input));
    switch (result.kind) {
      case 'match':
        return playDua(input.responseBuilder.speak(speech.playing(result.dua.title)), result.dua, 0)
          .withShouldEndSession(true)
          .getResponse();
      case 'no-match': {
        const command = controlCommand(result.heard);
        if (command) return CONTROL_HANDLERS[command].handle(input);
        console.warn(JSON.stringify({ event: 'dua-no-match', heard: result.heard }));
        return promptOrEnd(input, speech.noMatchInSession(), speech.noMatchOneShot());
      }
      case 'empty':
        return promptOrEnd(input, speech.launch(), speech.oneShotHint());
    }
  },
};
