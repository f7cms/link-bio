import { decodeEntities, fetchText, isHttpUrl, toAbsolute } from './remote';

export type FeedItem = {
  feedTitle?: string;
  title: string;
  url: string;
  date?: Date;
  image?: string;
  /** Set when the feed is a YouTube channel, so the card can play the video in place. */
  youtubeId?: string;
};

const FEED_ACCEPT = 'application/rss+xml,application/atom+xml,application/xml,text/xml,text/html;q=0.9,*/*;q=0.8';

const isFeed = (body: string): boolean => /<(rss|feed|rdf:RDF)\b/i.test(body.slice(0, 2000));

const tagText = (xml: string, name: string): string | undefined => {
  const match = new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, 'i').exec(xml);
  return match ? decodeEntities(match[1].replace(/<[^>]+>/g, '')) : undefined;
};

const attr = (xml: string, tag: string, name: string, filter?: RegExp): string | undefined => {
  for (const element of xml.match(new RegExp(`<${tag}\\b[^>]*>`, 'gi')) ?? []) {
    if (filter && !filter.test(element)) continue;
    const value = new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, 'i').exec(element)?.[1];
    if (value) return decodeEntities(value);
  }
  return undefined;
};

/**
 * A link that is itself an RSS or Atom feed, by its address alone: `.xml`/`.rss`/`.atom` files, a `/rss`, `/feed` or
 * `/atom` path (also `/blog/feed/`, `medium.com/feed/@someone`), or a WordPress-style `?feed=rss2`. It becomes a
 * "latest" card on Auto. A site's home page that only advertises its feed stays a link.
 */
export const isFeedUrl = (url: string): boolean => {
  try {
    const { pathname, searchParams } = new URL(url);
    const path = pathname.toLowerCase().replace(/\/+$/, '');
    if (/\.(xml|rss|atom)$/.test(path)) return true;
    const segments = path.split('/').filter(Boolean);
    const names = ['rss', 'rss2', 'feed', 'feeds', 'atom'];
    if (segments.length > 0 && (names.includes(segments.at(-1)!) || names.includes(segments[0]))) return true;
    const query = (searchParams.get('feed') ?? searchParams.get('format') ?? '').toLowerCase();
    return ['rss', 'rss2', 'atom'].includes(query);
  } catch {
    return false;
  }
};

/** A page (a blog, a YouTube channel) usually advertises its feed in a <link rel="alternate">. */
const discoverFeed = (html: string, base: string): string | undefined => {
  const href = attr(html, 'link', 'href', /type\s*=\s*["']application\/(rss|atom)\+xml["']/i);
  return toAbsolute(href, base);
};

/** The newest entry of an RSS/Atom feed, or of the feed a page links to. */
export const latestItem = async (url: string): Promise<FeedItem | null> => {
  if (!isHttpUrl(url)) return null;
  let feedUrl = url;
  let body = await fetchText(url, FEED_ACCEPT);
  if (body && !isFeed(body)) {
    const discovered = discoverFeed(body, url);
    if (!discovered) return null;
    feedUrl = discovered;
    body = await fetchText(discovered, FEED_ACCEPT);
  }
  if (!body || !isFeed(body)) return null;

  const firstItem = /<(item|entry)\b[\s\S]*?<\/\1>/i.exec(body)?.[0];
  if (!firstItem) return null;
  const feedTitle = tagText(body.slice(0, body.indexOf(firstItem)), 'title');
  const link =
    attr(firstItem, 'link', 'href', /rel\s*=\s*["']alternate["']/i) ??
    attr(firstItem, 'link', 'href') ??
    tagText(firstItem, 'link');
  const itemUrl = toAbsolute(link, feedUrl);
  const title = tagText(firstItem, 'title');
  if (!itemUrl || !title) return null;

  const youtubeId = tagText(firstItem, 'yt:videoId');
  const rawDate = tagText(firstItem, 'published') ?? tagText(firstItem, 'pubDate') ?? tagText(firstItem, 'updated');
  const date = rawDate ? new Date(rawDate) : undefined;
  const image = youtubeId
    ? `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`
    : toAbsolute(
        attr(firstItem, 'media:thumbnail', 'url') ??
          attr(firstItem, 'media:content', 'url', /medium\s*=\s*["']image["']|type\s*=\s*["']image\//i) ??
          attr(firstItem, 'enclosure', 'url', /type\s*=\s*["']image\//i) ??
          /<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i.exec(decodeEntities(firstItem))?.[1],
        itemUrl,
      );

  return {
    feedTitle,
    title,
    url: itemUrl,
    date: date && !Number.isNaN(date.getTime()) ? date : undefined,
    image,
    youtubeId,
  };
};
