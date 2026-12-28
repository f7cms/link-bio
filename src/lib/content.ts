import { z } from 'astro/zod';

import profileJson from '../content/profile.json';
import cardsJson from '../content/cards.json';

// Content is edited in F7CMS by people, so every value is lenient: a wrong or empty value falls back to a default
// and never fails the build.
const text = z.string().trim().catch('');

export const CARD_TYPES = [
  'auto',
  'link',
  'social',
  'image',
  'youtube',
  'spotify',
  'map',
  'text',
  'heading',
  'email',
  'latest',
] as const;
export const CARD_SIZES = ['auto', '1x1', '2x1', '2x2', '4x1', '4x2'] as const;
export const PATTERNS = ['none', 'dots', 'grid', 'waves'] as const;
export const THEME_MODES = ['auto', 'light', 'dark'] as const;

export type CardType = (typeof CARD_TYPES)[number];
export type CardSize = Exclude<(typeof CARD_SIZES)[number], 'auto'>;

const profileSchema = z.object({
  name: text,
  bio: text,
  avatar: text,
  verified: z.boolean().catch(false),
  location: text,
  action: z.object({ label: text, url: text }).catch({ label: '', url: '' }),
  theme: z
    .object({
      mode: z.enum(THEME_MODES).catch('auto'),
      accent: z
        .string()
        .trim()
        .regex(/^#[0-9a-fA-F]{6}$/)
        .catch('#1d9bf0'),
      pattern: z.enum(PATTERNS).catch('dots'),
    })
    .catch({ mode: 'auto', accent: '#1d9bf0', pattern: 'dots' }),
});

const cardSchema = z.object({
  // "auto" (the default): the card's kind is read from its URL, its size from its kind.
  type: z.enum(CARD_TYPES).catch('auto'),
  size: z.enum(CARD_SIZES).catch('auto'),
  tab: text,
  url: text,
  title: text,
  text: text,
  image: text,
});

export type Profile = z.infer<typeof profileSchema>;
export type CardContent = z.infer<typeof cardSchema>;

export const profile: Profile = profileSchema.parse(profileJson);

export const cards: CardContent[] = z
  .object({ items: z.array(z.unknown()).catch([]) })
  .catch({ items: [] })
  .parse(cardsJson)
  .items.map((item) => cardSchema.safeParse(item))
  .flatMap((result) => (result.success ? [result.data] : []));
