import { RequestEnvelope, ResponseEnvelope } from 'ask-sdk-model';
import { createSkillBuilder } from './skill';

const skill = createSkillBuilder().create();

/** Async handler: Lambda on Node 24 no longer supports callback-style handlers. */
export const handler = async (
  event: RequestEnvelope,
  _context?: unknown,
): Promise<ResponseEnvelope> => skill.invoke(event, _context);
