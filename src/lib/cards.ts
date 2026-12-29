import { cards, type CardContent, type CardSize } from './content';
import { isFeedUrl, latestItem } from './feed';
import { remoteImage } from './images';
import { findPlace, isGoogleMapsUrl, mapLinkUrl, readGoogleMapsLink, staticMap } from './geocode';
import { spotifyUriOf, youtubeIdOf, youtubeListEmbedUrl, youtubeEmbedUrl, youtubeMusicOf } from './media';
import { isSocialUrl, platformOf, readableOnWhite, type Platform } from './platforms';
import { isHttpUrl } from './remote';
import { hostOf, unfurl, youtubeOembed } from './unfurl';
import { withBase } from './withBase';

type Base = { size: CardSize | 'full'; tab: string };

export type Card = Base &
  (
    | { kind: 'link'; url: string; title: string; description?: string; image?: string; icon?: string; host: string }
    | { kind: 'social'; url: string; label: string; title?: string; platform: Platform }
    | { kind: 'image'; image: string; title: string; url?: string }
    | { kind: 'youtube'; id: string; title: string; thumbnail?: string; url: string }
    | {
        kind: 'music';
        embed: string;
        url: string;
        title: string;
        artist?: string;
        /** The square art, for a one-row card. */
        image?: string;
        /** YouTube's own frame, for a two-row card: what its player shows when it starts. */
        cover?: string;
        color: string;
        logo?: string;
      }
    | { kind: 'spotify'; uri: string; url: string; title: string; image?: string; color: string; logo?: string }
    | { kind: 'map'; label: string; image?: string; url: string }
    | { kind: 'text'; title: string; text: string }
    | { kind: 'heading'; title: string }
    | { kind: 'email'; address: string; title: string }
    | {
        kind: 'latest';
        url: string;
        title: string;
        feedTitle?: string;
        itemTitle: string;
        itemUrl: string;
        date?: Date;
        image?: string;
        youtubeId?: string;
      }
  );

const DEFAULT_SIZES: Record<Exclude<CardContent['type'], 'auto'>, CardSize> = {
  link: '4x1',
  social: '1x1',
  image: '2x2',
  youtube: '4x2',
  spotify: '4x1',
  map: '4x2',
  text: '2x2',
  heading: '4x1',
  email: '4x1',
  latest: '4x2',
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Kind = Exclude<CardContent['type'], 'auto'>;

/**
 * "Paste a link, get a card": the kind an "auto" card takes. A video or Spotify URL plays in place, a known social
 * platform becomes a brand tile, a Google Maps link a map, an email address a copy card; any other URL a link with its
 * preview. Without a URL, words make a text card and a lone title a section heading.
 */
const kindOf = (card: CardContent): Kind => {
  if (card.type !== 'auto') return card.type;
  const url = card.url;
  if (EMAIL.test(url.replace(/^mailto:/, ''))) return 'email';
  if (isHttpUrl(url)) {
    if (youtubeIdOf(url) || youtubeMusicOf(url)) return 'youtube';
    if (spotifyUriOf(url)) return 'spotify';
    if (isGoogleMapsUrl(url)) return 'map';
    // Before social: a YouTube channel's feed (youtube.com/feeds/videos.xml) is a feed, not a YouTube tile.
    if (isFeedUrl(url)) return 'latest';
    if (isSocialUrl(url)) return 'social';
    return 'link';
  }
  if (card.image) return 'image';
  if (card.text) return 'text';
  return 'heading';
};

const localCopy = async (src: string | undefined, width: number): Promise<string | undefined> => {
  if (!src) return undefined;
  return isHttpUrl(src) ? (await remoteImage(src, width))?.src : withBase(src);
};

const resolveCard = async (content: CardContent): Promise<Card | null> => {
  const card = { ...content, type: kindOf(content) };
  const base: Base = { size: card.size === 'auto' ? DEFAULT_SIZES[card.type] : card.size, tab: card.tab };
  switch (card.type) {
    case 'link': {
      if (!isHttpUrl(card.url)) return null;
      const preview = await unfurl(card.url);
      const wantsImage = base.size !== '1x1' && base.size !== '2x1' && base.size !== '4x1';
      return {
        ...base,
        kind: 'link',
        url: card.url,
        title: card.title || preview.title || hostOf(card.url),
        description: card.text || preview.description,
        image: card.image
          ? await localCopy(card.image, 800)
          : wantsImage
            ? await localCopy(preview.image, 800)
            : undefined,
        icon: await localCopy(preview.icon, 64),
        host: preview.siteName || hostOf(card.url),
      };
    }
    case 'social': {
      if (!isHttpUrl(card.url)) return null;
      const platform = platformOf(card.url);
      return { ...base, kind: 'social', url: card.url, platform, label: card.title || platform.name, title: card.title };
    }
    case 'image': {
      if (!card.image) return null;
      const image = await localCopy(card.image, 800);
      if (!image) return null;
      return { ...base, kind: 'image', image, title: card.title, url: isHttpUrl(card.url) ? card.url : undefined };
    }
    case 'youtube': {
      const music = youtubeMusicOf(card.url);
      if (music) {
        // Laid out like the Spotify player (a song is one row by default), but it plays in YouTube's player: YouTube
        // Music has none of its own for other sites.
        const watchUrl = music.id
          ? `https://www.youtube.com/watch?v=${music.id}`
          : `https://www.youtube.com/playlist?list=${music.list}`;
        const info = await youtubeOembed(watchUrl);
        const cover = music.id ? `https://i.ytimg.com/vi/${music.id}/hqdefault.jpg` : info.thumbnail;
        const art = cover ? await remoteImage(cover, 320, { videoFrameSquare: true }) : undefined;
        return {
          ...base,
          kind: 'music',
          embed: music.id ? youtubeEmbedUrl(music.id) : youtubeListEmbedUrl(music.list!),
          url: card.url,
          title: card.title || info.title || 'YouTube Music',
          // Songs uploaded by YouTube itself come from "<Artist> - Topic" channels.
          artist: info.author?.replace(/ - Topic$/, ''),
          image: art?.src,
          cover: cover ? await localCopy(cover, 960) : undefined,
          color: readableOnWhite(art?.color ?? '#3f3f46'),
          logo: platformOf('https://music.youtube.com').path,
        };
      }
      const id = youtubeIdOf(card.url);
      if (!id) return null;
      const preview = card.title ? {} : await youtubeOembed(`https://www.youtube.com/watch?v=${id}`);
      return {
        ...base,
        kind: 'youtube',
        id,
        url: `https://www.youtube.com/watch?v=${id}`,
        title: card.title || preview.title || 'Video',
        thumbnail: await localCopy(`https://i.ytimg.com/vi/${id}/hqdefault.jpg`, 960),
      };
    }
    case 'spotify': {
      const uri = spotifyUriOf(card.url);
      if (!uri) return null;
      const preview = await unfurl(card.url);
      const art = preview.image ? await remoteImage(preview.image, 320) : undefined;
      return {
        ...base,
        kind: 'spotify',
        uri,
        url: card.url,
        title: card.title || preview.title || 'Spotify',
        image: art?.src,
        // Like Spotify's own player: the card takes the cover's main colour, darkened until white text reads on it.
        color: readableOnWhite(art?.color ?? '#3f3f46'),
        logo: platformOf('https://open.spotify.com').path,
      };
    }
    case 'map': {
      // A link copied from Google Maps (in `url` or `text`) keeps its exact pin and opens as it was shared.
      const link = [card.url, card.text].find((value) => value && isGoogleMapsUrl(value));
      if (link) {
        const shared = await readGoogleMapsLink(link);
        const place = shared?.place ?? null;
        return {
          ...base,
          kind: 'map',
          label: card.title || shared?.name || 'Google Maps',
          image: place ? await staticMap(place) : undefined,
          url: link.trim(),
        };
      }
      const query = card.text || card.title;
      if (!query) return null;
      const place = await findPlace(query);
      return {
        ...base,
        kind: 'map',
        label: card.title || query,
        image: place ? await staticMap(place) : undefined,
        url: mapLinkUrl(query, place),
      };
    }
    case 'text':
      if (!card.text && !card.title) return null;
      return { ...base, kind: 'text', title: card.title, text: card.text };
    case 'heading':
      if (!card.title) return null;
      return { ...base, size: 'full', kind: 'heading', title: card.title };
    case 'email': {
      const address = card.text || card.url.replace(/^mailto:/, '');
      if (!EMAIL.test(address)) return null;
      return { ...base, kind: 'email', address, title: card.title || 'Email me' };
    }
    case 'latest': {
      const item = await latestItem(card.url);
      // A feed found by its address alone that cannot be read (down, not a feed after all) is still a working link.
      if (!item) return content.type === 'auto' ? resolveCard({ ...content, type: 'link' }) : null;
      return {
        ...base,
        kind: 'latest',
        url: card.url,
        title: card.title || 'Latest',
        feedTitle: item.feedTitle,
        itemTitle: item.title,
        itemUrl: item.url,
        date: item.date,
        image: await localCopy(item.image, 960),
        youtubeId: item.youtubeId,
      };
    }
  }
};

const resolveCards = async (cards: CardContent[]): Promise<Card[]> =>
  (await Promise.all(cards.map(resolveCard))).filter((card): card is Card => card !== null);

let resolved: Promise<Card[]> | undefined;

/** Resolved once per build: the page and the image endpoint share the same downloads. */
export const pageCards = (): Promise<Card[]> => (resolved ??= resolveCards(cards));
