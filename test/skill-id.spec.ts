import { invoke, launch, said } from './fixtures/requests';

describe('skill id verification', () => {
  it('accepts a request for this skill', async () => {
    const r = await invoke(launch());
    expect(said(r)).toBeTruthy();
  });

  it('rejects a request for another skill id', async () => {
    await expect(invoke(launch({ applicationId: 'amzn1.ask.skill.other' }))).rejects.toThrow(
      /skill id/i,
    );
  });
});
