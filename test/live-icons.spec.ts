import { useLiveIcons } from '../src/manifest/live-icons';

const local = JSON.stringify({
  manifest: {
    publishingInformation: {
      locales: {
        'en-US': {
          name: 'Life Dua',
          smallIconUri: 'file://assets/a.png',
          largeIconUri: 'file://assets/b.png',
        },
        'en-GB': {
          name: 'Life Dua',
          smallIconUri: 'file://assets/c.png',
          largeIconUri: 'file://assets/d.png',
        },
      },
    },
  },
});
const live = JSON.stringify({
  manifest: {
    publishingInformation: {
      locales: {
        'en-US': {
          smallIconUri: 'https://cdn.example/us-s.png',
          largeIconUri: 'https://cdn.example/us-l.png',
        },
        'en-GB': {
          smallIconUri: 'https://cdn.example/gb-s.png',
          largeIconUri: 'https://cdn.example/gb-l.png',
        },
      },
    },
  },
});

describe('useLiveIcons', () => {
  it('replaces file:// icons with the existing skill icon urls', () => {
    const out = JSON.parse(useLiveIcons(local, live)).manifest.publishingInformation.locales;
    expect(out['en-US'].smallIconUri).toBe('https://cdn.example/us-s.png');
    expect(out['en-US'].largeIconUri).toBe('https://cdn.example/us-l.png');
    expect(out['en-GB'].smallIconUri).toBe('https://cdn.example/gb-s.png');
  });

  it('keeps everything else in the local manifest', () => {
    const out = JSON.parse(useLiveIcons(local, live)).manifest.publishingInformation.locales;
    expect(out['en-US'].name).toBe('Life Dua');
  });

  it('fails if the existing skill has no icon for a locale', () => {
    const noGb = JSON.stringify({
      manifest: {
        publishingInformation: {
          locales: {
            'en-US': { smallIconUri: 'https://x/s.png', largeIconUri: 'https://x/l.png' },
          },
        },
      },
    });
    expect(() => useLiveIcons(local, noGb)).toThrow(/en-GB/);
  });

  it('leaves non-file icon urls alone', () => {
    const https = local.replace('file://assets/a.png', 'https://keep.example/a.png');
    const out = JSON.parse(useLiveIcons(https, live)).manifest.publishingInformation.locales;
    expect(out['en-US'].smallIconUri).toBe('https://keep.example/a.png');
  });
});
