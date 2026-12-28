// Build-time requests to other sites (link previews, feeds, map lookups). Any failure returns null: a site that is
// down or blocks bots must never fail the build, the card just falls back to what the user typed.

const TIMEOUT_MS = 8000;
const USER_AGENT = 'Mozilla/5.0 (compatible; F7CMS-LinkBio/2.0; +https://f7cms.com)';
const cache = new Map<string, Promise<string | null>>();

const load = async (url: string, accept: string): Promise<string | null> => {
  try {
    const response = await fetch(url, {
      headers: { 'user-agent': USER_AGENT, accept, 'accept-language': 'en' },
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return await response.text();
  } catch {
    return null;
  }
};

/** Fetches a URL once per build (the dev server reuses the answer too). */
export const fetchText = (url: string, accept = 'text/html,application/xhtml+xml,*/*'): Promise<string | null> => {
  const key = `${accept} ${url}`;
  if (!cache.has(key)) cache.set(key, load(url, accept));
  return cache.get(key)!;
};

export const decodeEntities = (value: string): string =>
  value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .trim();

export const toAbsolute = (value: string | undefined, base: string): string | undefined => {
  if (!value) return undefined;
  try {
    const url = new URL(decodeEntities(value), base);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined;
  } catch {
    return undefined;
  }
};

export const isHttpUrl = (value: string): boolean => {
  try {
    const { protocol } = new URL(value);
    return protocol === 'https:' || protocol === 'http:';
  } catch {
    return false;
  }
};
