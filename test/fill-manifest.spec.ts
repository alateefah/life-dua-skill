import { fillManifest } from '../src/manifest/fill-manifest';

const template =
  '{"uri":"arn:aws:lambda:us-east-1:{{AWS_ACCOUNT_ID}}:function:life-dua-skill:live"}';

describe('fillManifest', () => {
  it('fills the placeholder', () => {
    expect(fillManifest(template, '111111111111')).toBe(
      '{"uri":"arn:aws:lambda:us-east-1:111111111111:function:life-dua-skill:live"}',
    );
  });

  it.each(['', '123', '12345678901a', '1234567890123'])(
    'rejects a missing or non-12-digit id (%p)',
    (id) => {
      expect(() => fillManifest(template, id)).toThrow('AWS_ACCOUNT_ID must be 12 digits');
    },
  );

  it('fails if the placeholder is absent', () => {
    expect(() => fillManifest('{"uri":"x"}', '111111111111')).toThrow(/placeholder/i);
  });
});
