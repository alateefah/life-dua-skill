export interface HeadResult {
  status: number;
  contentType: string | null;
}

/** Checks every recording is reachable audio. Returns problem lines; empty means all good. */
export async function checkAudio(
  urls: readonly string[],
  head: (url: string) => Promise<HeadResult>,
): Promise<string[]> {
  const problems: string[] = [];
  for (const url of urls) {
    try {
      const { status, contentType } = await head(url);
      if (status !== 200) problems.push(`${url}: HTTP ${status}`);
      else if (!contentType?.startsWith('audio/')) {
        problems.push(`${url}: not audio (content-type ${contentType ?? 'none'})`);
      }
    } catch (e) {
      problems.push(`${url}: ${(e as Error).message}`);
    }
  }
  return problems;
}
