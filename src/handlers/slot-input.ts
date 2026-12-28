import { getSlot, HandlerInput } from 'ask-sdk-core';
import { SlotInput } from '../domain/resolve-dua.types';

/** Read the `dua` slot: raw value plus ids from every authority that matched. */
export function slotInputFrom(input: HandlerInput): SlotInput | undefined {
  const slot = getSlot(input.requestEnvelope, 'dua');
  if (!slot) return undefined;
  const resolutionIds = (slot.resolutions?.resolutionsPerAuthority ?? [])
    .filter((a) => a.status?.code === 'ER_SUCCESS_MATCH')
    .flatMap((a) => (a.values ?? []).map((v) => v.value.id));
  return { value: slot.value, resolutionIds };
}
