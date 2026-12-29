import { createHash } from 'node:crypto';

import sharp from 'sharp';

import { withBase } from './withBase';

// Pictures from other sites (link previews, thumbnails, cover art, map tiles) are downloaded once at build time,
// resized and served from this site as WebP: visitors make no third-party request and the page stays fast. Astro's
// own image pipeline is not used for them on purpose: one unreachable or broken remote image would fail the whole
// build there, here it only drops that picture.

const TIMEOUT_MS = 10_000;
const MAX_BYTES = 15 * 1024 * 1024;
export const USER_AGENT = 'F7CMS-LinkBio/2.0 (+https://f7cms.com)';

export type LocalImage = { src: string; /** Dominant colour, `#rrggbb`. */ color: string };

const files = new Map<string, Buffer>();
const pending = new Map<string, Promise<LocalImage | undefined>>();

const hex = (value: number) => value.toString(16).padStart(2, '0');

export const download = async (url: string): Promise<Buffer | undefined> => {
  try {
    const response = await fetch(url, {
      headers: { 'user-agent': USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return undefined;
    const bytes = Buffer.from(await response.arrayBuffer());
    return bytes.length > 0 && bytes.length <= MAX_BYTES ? bytes : undefined;
  } catch {
    return undefined;
  }
};

/** Stores a finished WebP under a name derived from `key` and returns its URL on this site. */
export const storeImage = (key: string, webp: Buffer): string => {
  const name = `${createHash('sha1').update(key).digest('hex').slice(0, 16)}.webp`;
  files.set(name, webp);
  return withBase(`/remote/${name}`);
};

/**
 * YouTube's covers are 4:3 frames with a 16:9 picture letterboxed in the middle; a song's art is the square in the
 * centre of that picture. Cutting it out keeps the black bars out of the cover and out of the card's colour.
 */
const centreSquareOfVideoFrame = async (image: sharp.Sharp): Promise<sharp.Sharp> => {
  const { width = 0, height = 0 } = await image.metadata();
  const side = Math.min(height, Math.round((width * 9) / 16));
  if (side <= 0) return image;
  return image.extract({
    left: Math.round((width - side) / 2),
    top: Math.round((height - side) / 2),
    width: side,
    height: side,
  });
};

const convert = async (url: string, width: number, isVideoFrame: boolean): Promise<LocalImage | undefined> => {
  const bytes = await download(url);
  if (!bytes) return undefined;
  try {
    const source = sharp(bytes, { animated: false });
    const image = isVideoFrame ? sharp(await (await centreSquareOfVideoFrame(source)).toBuffer()) : source;
    const { dominant } = await image.clone().stats();
    const webp = await image.resize({ width, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
    return {
      src: storeImage(`${width} ${isVideoFrame ? 'square ' : ''}${url}`, webp),
      color: `#${hex(dominant.r)}${hex(dominant.g)}${hex(dominant.b)}`,
    };
  } catch {
    return undefined;
  }
};

/**
 * A local copy of a remote picture, or undefined when it cannot be fetched or read. `videoFrameSquare`: the square in
 * the middle of a YouTube cover (a song's art).
 */
export const remoteImage = (
  url: string,
  width: number,
  { videoFrameSquare = false }: { videoFrameSquare?: boolean } = {},
): Promise<LocalImage | undefined> => {
  const key = `${width} ${videoFrameSquare ? 'square ' : ''}${url}`;
  if (!pending.has(key)) pending.set(key, convert(url, width, videoFrameSquare));
  return pending.get(key)!;
};

export const imageFiles = (): Map<string, Buffer> => files;
