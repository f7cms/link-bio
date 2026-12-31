import * as icons from 'simple-icons';

import { hostOf } from './unfurl';
import { standInOf } from './sample';

export type Platform = {
  name: string;
  /** Brand colour, `#rrggbb`. */
  color: string;
  /** SVG path on a 24×24 viewBox; missing when the icon set has no logo for the brand. */
  path?: string;
};

// `under`: only links below this path (GitHub Sponsors lives on github.com), so such an entry comes before its host's.
type Known = { name: string; icon: string; color?: string; path?: string; hosts: string[]; under?: string };

// LinkedIn asked simple-icons to remove its logo; this is the path the set shipped under CC0 before that. LinkedIn's
// brand guidelines allow its logo for linking to a LinkedIn profile.
const LINKEDIN_PATH =
  'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z';

// Hostnames → brand. `icon` is the simple-icons export name without the `si` prefix; some brands have asked the
// icon set to drop their logo, so `color` keeps the tile on-brand even when the icon is missing.
const KNOWN: Known[] = [
  { name: 'Instagram', icon: 'Instagram', hosts: ['instagram.com'] },
  // Before YouTube: music.youtube.com is a YouTube host too.
  { name: 'YouTube Music', icon: 'Youtubemusic', hosts: ['music.youtube.com'] },
  { name: 'YouTube', icon: 'Youtube', hosts: ['youtube.com', 'youtu.be', 'm.youtube.com'] },
  { name: 'X', icon: 'X', hosts: ['x.com', 'twitter.com'] },
  { name: 'TikTok', icon: 'Tiktok', hosts: ['tiktok.com'] },
  { name: 'Facebook', icon: 'Facebook', hosts: ['facebook.com', 'fb.com'] },
  { name: 'LinkedIn', icon: 'Linkedin', color: '#0a66c2', path: LINKEDIN_PATH, hosts: ['linkedin.com'] },
  { name: 'GitHub Sponsors', icon: 'Githubsponsors', hosts: ['github.com'], under: '/sponsors/' },
  { name: 'GitHub', icon: 'Github', hosts: ['github.com'] },
  { name: 'GitLab', icon: 'Gitlab', hosts: ['gitlab.com'] },
  { name: 'Threads', icon: 'Threads', hosts: ['threads.net', 'threads.com'] },
  { name: 'Bluesky', icon: 'Bluesky', hosts: ['bsky.app'] },
  { name: 'Twitch', icon: 'Twitch', hosts: ['twitch.tv'] },
  { name: 'Discord', icon: 'Discord', hosts: ['discord.gg', 'discord.com'] },
  { name: 'Spotify', icon: 'Spotify', hosts: ['open.spotify.com', 'spotify.com'] },
  { name: 'SoundCloud', icon: 'Soundcloud', hosts: ['soundcloud.com'] },
  { name: 'Behance', icon: 'Behance', hosts: ['behance.net'] },
  { name: 'Dribbble', icon: 'Dribbble', hosts: ['dribbble.com'] },
  { name: 'Medium', icon: 'Medium', hosts: ['medium.com'] },
  { name: 'Substack', icon: 'Substack', hosts: ['substack.com'] },
  { name: 'Pinterest', icon: 'Pinterest', hosts: ['pinterest.com'] },
  { name: 'Reddit', icon: 'Reddit', hosts: ['reddit.com'] },
  { name: 'Telegram', icon: 'Telegram', hosts: ['t.me', 'telegram.me'] },
  { name: 'WhatsApp', icon: 'Whatsapp', hosts: ['wa.me', 'whatsapp.com'] },
  { name: 'Snapchat', icon: 'Snapchat', hosts: ['snapchat.com'] },
  { name: 'Patreon', icon: 'Patreon', hosts: ['patreon.com'] },
  { name: 'PayPal', icon: 'Paypal', hosts: ['paypal.me', 'paypal.com'] },
  { name: 'Venmo', icon: 'Venmo', hosts: ['venmo.com'] },
  { name: 'Cash App', icon: 'Cashapp', hosts: ['cash.app'] },
  { name: 'Revolut', icon: 'Revolut', hosts: ['revolut.me'] },
  { name: 'Ko-fi', icon: 'Kofi', hosts: ['ko-fi.com'] },
  { name: 'Buy Me a Coffee', icon: 'Buymeacoffee', hosts: ['buymeacoffee.com'] },
  { name: 'Vimeo', icon: 'Vimeo', hosts: ['vimeo.com'] },
  { name: 'Etsy', icon: 'Etsy', hosts: ['etsy.com'] },
  // A store on its own domain cannot be told apart from any website: it stays a link with its title and picture.
  { name: 'Shopify', icon: 'Shopify', hosts: ['myshopify.com', 'shop.app'] },
  { name: 'Gumroad', icon: 'Gumroad', hosts: ['gumroad.com'] },
  {
    name: 'Mastodon',
    icon: 'Mastodon',
    hosts: [
      'mastodon.social',
      'mastodon.online',
      'mastodon.world',
      'mstdn.social',
      'mas.to',
      'fosstodon.org',
      'hachyderm.io',
      'infosec.exchange',
      'techhub.social',
    ],
  },
];

type SimpleIcon = { title: string; hex: string; path: string };
const iconSet = icons as unknown as Record<string, SimpleIcon | undefined>;

const matches = (host: string, candidate: string): boolean => host === candidate || host.endsWith(`.${candidate}`);

// Mastodon has thousands of servers: one named after it counts too (mastodon.example, example.mstdn.jp).
const MASTODON_HOST = /(^|\.)(mastodon|mstdn)\./;

const knownOf = (link: string): Known | undefined => {
  // The sample person's links (f7cms.com/samrivera/github) count as the network they stand for.
  const url = standInOf(link);
  const host = hostOf(url);
  let path = '';
  try {
    path = new URL(url).pathname.toLowerCase();
  } catch {
    // Not a URL: matched by host alone.
  }
  const known = KNOWN.find(
    (entry) =>
      entry.hosts.some((candidate) => matches(host, candidate)) && (!entry.under || path.startsWith(entry.under)),
  );
  return known ?? (MASTODON_HOST.test(host) ? KNOWN.find((entry) => entry.name === 'Mastodon') : undefined);
};

/** True for a URL on a social platform this template has a tile for. */
export const isSocialUrl = (url: string): boolean => Boolean(knownOf(url));

/** The brand of a profile URL, or a neutral tile named after the host. */
export const platformOf = (url: string): Platform => {
  const host = hostOf(standInOf(url));
  const known = knownOf(url);
  if (!known) return { name: host, color: '#64748b' };
  const icon = iconSet[`si${known.icon}`];
  return {
    name: known.name,
    color: known.color ?? (icon ? `#${icon.hex}` : '#64748b'),
    path: icon?.path ?? known.path,
  };
};

/** White or near-black, whichever reads better on the brand colour. */
export const textOn = (hex: string): string => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.6 ? '#111827' : '#ffffff';
};

/** Darkens a colour step by step until white text on it has at least 4.5:1 contrast (WCAG AA). */
export const readableOnWhite = (hex: string): string => {
  let [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const contrast = () => 1.05 / (0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b) + 0.05);
  while (contrast() < 4.5) [r, g, b] = [r, g, b].map((value) => Math.floor(value * 0.9));
  return `#${[r, g, b].map((value) => value.toString(16).padStart(2, '0')).join('')}`;
};
