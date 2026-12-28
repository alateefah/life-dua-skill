import { ResponseBuilder } from 'ask-sdk-core';
import { audioUrl } from '../catalog/catalog';
import { Dua } from '../catalog/dua.types';

/**
 * Play a recording; the token is always the entry's current id. Leaves shouldEndSession unset:
 * PlaybackController responses must not carry it, intent handlers add it themselves.
 */
export function playDua(rb: ResponseBuilder, dua: Dua, offsetMs: number): ResponseBuilder {
  return rb.addAudioPlayerPlayDirective('REPLACE_ALL', audioUrl(dua), dua.id, offsetMs, undefined);
}
