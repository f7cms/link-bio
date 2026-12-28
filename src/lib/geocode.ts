import sharp from 'sharp';

import { download, storeImage } from './images';
import { fetchText } from './remote';

export type Place = { lat: number; lon: number };

const COORDINATES = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/;

/** "41.01, 28.97" is used as is; a place name is looked up once at build time (OpenStreetMap Nominatim). */
export const findPlace = async (query: string): Promise<Place | null> => {
  const pair = COORDINATES.exec(query);
  if (pair) return { lat: Number(pair[1]), lon: Number(pair[2]) };
  if (!query.trim()) return null;
  const body = await fetchText(
    `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`,
    'application/json',
  );
  try {
    const [first] = JSON.parse(body ?? '[]') as { lat: string; lon: string }[];
    return first ? { lat: Number(first.lat), lon: Number(first.lon) } : null;
  } catch {
    return null;
  }
};

const TILE = 256;
const ZOOM = 15;
const WIDTH = 768;
const HEIGHT = 512;

/** Web Mercator: the place's position in pixels at `zoom`. */
const toPixels = ({ lat, lon }: Place, zoom: number) => {
  const scale = TILE * 2 ** zoom;
  const sin = Math.sin((lat * Math.PI) / 180);
  return {
    x: ((lon + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
  };
};

/**
 * A still map centred on the place: the OpenStreetMap tiles around it are downloaded once at build time and
 * stitched into one WebP (a handful of tiles per build, within the tile usage policy). Undefined if any tile fails.
 */
export const staticMap = async (place: Place): Promise<string | undefined> => {
  const center = toPixels(place, ZOOM);
  const left = center.x - WIDTH / 2;
  const top = center.y - HEIGHT / 2;
  const firstX = Math.floor(left / TILE);
  const firstY = Math.floor(top / TILE);
  const lastX = Math.floor((left + WIDTH - 1) / TILE);
  const lastY = Math.floor((top + HEIGHT - 1) / TILE);
  const max = 2 ** ZOOM;

  const jobs: Promise<{ input: Buffer; left: number; top: number } | undefined>[] = [];
  for (let ty = firstY; ty <= lastY; ty++) {
    for (let tx = firstX; tx <= lastX; tx++) {
      const wrappedX = ((tx % max) + max) % max;
      jobs.push(
        download(`https://tile.openstreetmap.org/${ZOOM}/${wrappedX}/${ty}.png`).then((input) =>
          input ? { input, left: (tx - firstX) * TILE, top: (ty - firstY) * TILE } : undefined,
        ),
      );
    }
  }
  const tiles = await Promise.all(jobs);
  if (tiles.some((tile) => !tile)) return undefined;

  try {
    const sheet = await sharp({
      create: {
        width: (lastX - firstX + 1) * TILE,
        height: (lastY - firstY + 1) * TILE,
        channels: 3,
        background: '#e5e3df',
      },
    })
      .composite(tiles as { input: Buffer; left: number; top: number }[])
      .png()
      .toBuffer();
    const webp = await sharp(sheet)
      .extract({
        left: Math.round(left - firstX * TILE),
        top: Math.round(top - firstY * TILE),
        width: WIDTH,
        height: HEIGHT,
      })
      .webp({ quality: 80 })
      .toBuffer();
    return storeImage(`map ${ZOOM} ${place.lat.toFixed(5)} ${place.lon.toFixed(5)}`, webp);
  } catch {
    return undefined;
  }
};

const GOOGLE_HOST = /^(?:www\.|maps\.)?google\.[a-z]{2,3}(?:\.[a-z]{2})?$/;

/** A link copied from Google Maps: a share link (`maps.app.goo.gl/…`, `goo.gl/maps/…`) or a `google.com/maps/…` page. */
export const isGoogleMapsUrl = (value: string): boolean => {
  try {
    const { hostname, pathname } = new URL(value.trim());
    const host = hostname.toLowerCase();
    if (host === 'maps.app.goo.gl') return true;
    if (host === 'goo.gl') return pathname.startsWith('/maps');
    if (host.startsWith('maps.google.')) return GOOGLE_HOST.test(host);
    return GOOGLE_HOST.test(host) && pathname.startsWith('/maps');
  } catch {
    return false;
  }
};

const isShareLink = (url: URL) => url.hostname === 'maps.app.goo.gl' || url.hostname === 'goo.gl';

/** Where a share link points: its redirects are read one at a time, so a consent page further on never matters. */
const expand = async (link: string): Promise<URL | null> => {
  let url = new URL(link.trim());
  for (let hop = 0; hop < 3 && isShareLink(url); hop++) {
    try {
      const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(8000) });
      const next = response.headers.get('location');
      if (!next) return null;
      url = new URL(next, url);
    } catch {
      return null;
    }
  }
  return isShareLink(url) ? null : url;
};

type SharedPlace = { name?: string; place: Place | null };
const mapsCache = new Map<string, Promise<SharedPlace | null>>();

const PIN = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/;
const VIEW = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/;
const PLACE_NAME = /\/maps\/place\/([^/@]+)/;

/**
 * The place a Google Maps link shows, read from the link itself at build time: its pin (or the map's centre) and the
 * name Google gives it. Share links are expanded first. Null when nothing can be read.
 */
export const readGoogleMapsLink = async (link: string): Promise<SharedPlace | null> => {
  const cache = mapsCache.get(link);
  if (cache) return cache;
  const job = (async () => {
    const url = await expand(link);
    if (!url) return null;
    const text = decodeURIComponent(url.pathname + url.hash);
    const pin = PIN.exec(text) ?? VIEW.exec(text);
    const name = PLACE_NAME.exec(url.pathname)?.[1];
    const query = url.searchParams.get('query') ?? url.searchParams.get('q') ?? '';
    const decodedName = name ? decodeURIComponent(name.replace(/\+/g, ' ')) : undefined;
    const place = pin
      ? { lat: Number(pin[1]), lon: Number(pin[2]) }
      : await findPlace(decodedName ?? query);
    return { name: decodedName ?? (COORDINATES.test(query) ? undefined : query || undefined), place };
  })();
  mapsCache.set(link, job);
  return job;
};

/** Google Maps' documented, key-free search link: on phones it opens the Maps app. */
export const mapLinkUrl = (query: string, place: Place | null): string => {
  const target = COORDINATES.test(query) && place ? `${place.lat},${place.lon}` : query;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(target)}`;
};
