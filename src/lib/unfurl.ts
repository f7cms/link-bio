import { decodeEntities, fetchText, isHttpUrl, toAbsolute } from './remote';

export type Preview = {
  title?: string;
  description?: string;
  image?: string;
  siteName?: string;
  icon?: string;
};

const metaContent = (html: string, keys: string[]): string | undefined => {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const key = /\b(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    if (!key || !keys.includes(key)) continue;
    const content = /\bcontent\s*=\s*(["'])([\s\S]*?)\1/i.exec(tag)?.[2];
    if (content) return decodeEntities(content);
  }
  return undefined;
};

const iconHref = (html: string): string | undefined => {
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const rel = /\brel\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase() ?? '';
    if (!rel.split(/\s+/).some((part) => part === 'icon' || part === 'apple-touch-icon')) continue;
    const href = /\bhref\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
    if (href) return href;
  }
  return undefined;
};

/** Reads a page's Open Graph / Twitter card tags at build time. */
export const unfurl = async (url: string): Promise<Preview> => {
  if (!isHttpUrl(url)) return {};
  const html = await fetchText(url);
  if (!html) return {};
  // Some pages (YouTube) carry megabytes of inline script before their meta tags, so the whole page is read.
  const head = html;
  const titleTag = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1];
  return {
    title: metaContent(head, ['og:title', 'twitter:title']) ?? (titleTag ? decodeEntities(titleTag) : undefined),
    description: metaContent(head, ['og:description', 'twitter:description', 'description']),
    image: toAbsolute(metaContent(head, ['og:image', 'og:image:url', 'twitter:image', 'twitter:image:src']), url),
    siteName: metaContent(head, ['og:site_name', 'application-name']),
    icon: toAbsolute(iconHref(head) ?? '/favicon.ico', url),
  };
};

/**
 * YouTube's oEmbed answer for a video or playlist: its title and channel. Unlike the watch page, it is small and
 * answers servers too (a build machine often gets a consent page instead of the video's meta tags).
 */
export const youtubeOembed = async (url: string): Promise<{ title?: string; author?: string; thumbnail?: string }> => {
  const json = await fetchText(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`, 'application/json');
  if (!json) return {};
  try {
    const data = JSON.parse(json) as { title?: unknown; author_name?: unknown; thumbnail_url?: unknown };
    const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined);
    return { title: text(data.title), author: text(data.author_name), thumbnail: text(data.thumbnail_url) };
  } catch {
    return {};
  }
};

export const hostOf = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};
