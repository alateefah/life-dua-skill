interface LocaleInfo {
  smallIconUri?: string;
  largeIconUri?: string;
}
interface ManifestFile {
  manifest: { publishingInformation: { locales: Record<string, LocaleInfo> } };
}

const ICON_KEYS = ['smallIconUri', 'largeIconUri'] as const;

/**
 * smapi cannot upload the package's `file://` icons, so copy the icon urls the skill already has.
 * Other fields stay as committed; an icon that is already a normal url is kept.
 */
export function useLiveIcons(localJson: string, liveJson: string): string {
  const local = JSON.parse(localJson) as ManifestFile;
  const live = JSON.parse(liveJson) as ManifestFile;
  const liveLocales = live.manifest.publishingInformation.locales;

  for (const [locale, info] of Object.entries(local.manifest.publishingInformation.locales)) {
    for (const key of ICON_KEYS) {
      if (!info[key]?.startsWith('file://')) continue;
      const existing = liveLocales[locale]?.[key];
      if (!existing) throw new Error(`the existing skill has no ${key} for ${locale}`);
      info[key] = existing;
    }
  }
  return JSON.stringify(local, null, 2) + '\n';
}
