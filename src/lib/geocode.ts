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

/** Google Maps' documented, key-free search link: on phones it opens the Maps app. */
export const mapLinkUrl = (query: string, place: Place | null): string => {
  const target = COORDINATES.test(query) && place ? `${place.lat},${place.lon}` : query;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(target)}`;
};
