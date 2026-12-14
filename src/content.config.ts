import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const profile = defineCollection({
  loader: glob({ pattern: "**/*.json", base: "./src/content/profile" }),
  schema: z.object({
    name: z.string(),
    subtitle: z.string(),
    avatar: z.string(),
    verified: z.boolean().default(false),
  })
});

const socials = defineCollection({
  loader: glob({ pattern: "**/*.json", base: "./src/content/socials" }),
  schema: z.object({
    items: z.array(z.object({
      platform: z.string(),
      url: z.string().url(),
      icon: z.string(),
    }))
  })
});

const links = defineCollection({
  loader: glob({ pattern: "**/*.json", base: "./src/content/links" }),
  schema: z.object({
    items: z.array(z.object({
      title: z.string(),
      url: z.string(),
      order: z.number().optional()
    }))
  })
});

export const collections = {
  profile,
  socials,
  links
};
