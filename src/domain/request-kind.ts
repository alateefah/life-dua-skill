const SILENT_PREFIXES = ['AudioPlayer.', 'PlaybackController.', 'System.'];

/** Requests whose response must carry no speech, reprompt or card. */
export function isSilentRequest(requestType: string): boolean {
  return (
    requestType === 'SessionEndedRequest' || SILENT_PREFIXES.some((p) => requestType.startsWith(p))
  );
}
