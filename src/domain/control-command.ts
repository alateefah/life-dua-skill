import { normalisePhrase } from './normalise-phrase';

export type ControlCommand = 'start-over' | 'resume' | 'pause' | 'stop';

/**
 * Playback words the open `dua` slot can capture ("start over" → start {dua} with dua="over",
 * or a bare "resume" through the slot-only intent). Routed to the real action, never to no-match.
 */
const COMMANDS: Record<string, ControlCommand> = {
  over: 'start-over',
  'start over': 'start-over',
  again: 'start-over',
  repeat: 'start-over',
  'from the beginning': 'start-over',
  resume: 'resume',
  continue: 'resume',
  pause: 'pause',
  stop: 'stop',
  cancel: 'stop',
};

export function controlCommand(heard: string): ControlCommand | null {
  return COMMANDS[normalisePhrase(heard)] ?? null;
}
