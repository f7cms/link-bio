import type { APIRoute, GetStaticPaths } from 'astro';

import { pageCards } from '../../lib/cards';
import { imageFiles } from '../../lib/images';

export const getStaticPaths: GetStaticPaths = async () => {
  await pageCards();
  return [...imageFiles().keys()].map((name) => ({ params: { name } }));
};

export const GET: APIRoute = async ({ params }) => {
  await pageCards();
  const file = imageFiles().get(params.name ?? '');
  if (!file) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(file), { headers: { 'content-type': 'image/webp' } });
};
