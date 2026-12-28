import { DUAS } from '../src/catalog/duas';
import { resolveDua } from '../src/domain/resolve-dua';

function idOf(r: ReturnType<typeof resolveDua>): string | undefined {
  return r.kind === 'match' ? r.dua.id : undefined;
}

describe('resolveDua', () => {
  it('every catalog phrase resolves to its entry', () => {
    for (const d of DUAS) {
      for (const p of d.phrases) expect(idOf(resolveDua({ value: p }))).toBe(d.id);
    }
  });

  it('resolution id wins over raw value', () => {
    expect(idOf(resolveDua({ value: 'morning dua', resolutionIds: ['evening-omar-hisham'] }))).toBe(
      'evening-omar-hisham',
    );
  });

  it('unknown resolution id falls back to raw text', () => {
    expect(idOf(resolveDua({ value: 'nasfat', resolutionIds: ['gone'] }))).toBe('nasfat');
  });

  it('raw-text fallback resolves casing and the-prefix', () => {
    expect(idOf(resolveDua({ value: 'The Mufti Menk Morning Dua' }))).toBe('morning-mufti-menk');
    expect(idOf(resolveDua({ value: '  Nasfat   Prayer. ' }))).toBe('nasfat');
  });

  it('raw-text fallback ignores apostrophes and possessives', () => {
    expect(idOf(resolveDua({ value: "Mufti Menk's morning dua" }))).toBe('morning-mufti-menk');
    expect(idOf(resolveDua({ value: "morning du'a" }))).toBe('morning-omar-hisham');
    expect(idOf(resolveDua({ value: 'evening du’a' }))).toBe('evening-omar-hisham');
  });

  it('"morning dua" is Omar Hisham, "morning dua by mufti menk" is Mufti Menk', () => {
    expect(idOf(resolveDua({ value: 'morning dua' }))).toBe('morning-omar-hisham');
    expect(idOf(resolveDua({ value: 'morning dua by mufti menk' }))).toBe('morning-mufti-menk');
  });

  it('same for evening', () => {
    expect(idOf(resolveDua({ value: 'evening dua' }))).toBe('evening-omar-hisham');
    expect(idOf(resolveDua({ value: 'evening dua by mufti menk' }))).toBe('evening-mufti-menk');
    expect(idOf(resolveDua({ value: 'mufti menk evening dua' }))).toBe('evening-mufti-menk');
  });

  it('"nasfat prayer" is Nasfat', () => {
    expect(idOf(resolveDua({ value: 'nasfat prayer' }))).toBe('nasfat');
  });

  it('unknown phrase is a no-match carrying what was heard', () => {
    expect(resolveDua({ value: 'ayatul kursi' })).toEqual({
      kind: 'no-match',
      heard: 'ayatul kursi',
    });
  });

  it('undefined slot or blank value is empty', () => {
    expect(resolveDua(undefined)).toEqual({ kind: 'empty' });
    expect(resolveDua({ value: '   ' })).toEqual({ kind: 'empty' });
    expect(resolveDua({})).toEqual({ kind: 'empty' });
  });
});
