import { CustomSkillBuilder, SkillBuilders } from 'ask-sdk-core';
import { SKILL_ID } from './config';
import { requestLogInterceptor } from './logging/request-log';
import { audioPlayerEventsHandler } from './handlers/audio-player-events.handler';
import { catchAllHandler } from './handlers/catch-all.handler';
import { errorHandler } from './handlers/error.handler';
import { fallbackHandler } from './handlers/fallback.handler';
import { helpHandler } from './handlers/help.handler';
import { launchHandler } from './handlers/launch.handler';
import { legacyIntentHandler } from './handlers/legacy-intent.handler';
import { navigateHomeHandler } from './handlers/navigate-home.handler';
import { noPlaylistHandler } from './handlers/no-playlist.handler';
import { pauseHandler } from './handlers/pause.handler';
import { playDuaHandler } from './handlers/play-dua.handler';
import { playbackControllerHandler } from './handlers/playback-controller.handler';
import { resumeHandler } from './handlers/resume.handler';
import { sessionEndedHandler } from './handlers/session-ended.handler';
import { startOverHandler } from './handlers/start-over.handler';
import { stopCancelHandler } from './handlers/stop-cancel.handler';
import { systemExceptionHandler } from './handlers/system-exception.handler';
import { unsupportedHandler } from './handlers/unsupported.handler';

export function createSkillBuilder(): CustomSkillBuilder {
  return SkillBuilders.custom()
    .addRequestHandlers(
      launchHandler,
      playDuaHandler,
      legacyIntentHandler,
      helpHandler,
      fallbackHandler,
      stopCancelHandler,
      pauseHandler,
      resumeHandler,
      startOverHandler,
      noPlaylistHandler,
      unsupportedHandler,
      navigateHomeHandler,
      playbackControllerHandler,
      audioPlayerEventsHandler,
      systemExceptionHandler,
      sessionEndedHandler,
      catchAllHandler, // must stay last
    )
    .addRequestInterceptors(requestLogInterceptor)
    .addErrorHandlers(errorHandler)
    .withSkillId(SKILL_ID);
}
