const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

export const youtubeIdOf = (url: string): string | undefined => {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^(www|m|music)\./, '');
    let id: string | null | undefined;
    if (host === 'youtu.be') id = parsed.pathname.slice(1).split('/')[0];
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      id = parsed.searchParams.get('v') ?? /^\/(?:shorts|embed|live)\/([^/?#]+)/.exec(parsed.pathname)?.[1];
    }
    return id && YOUTUBE_ID.test(id) ? id : undefined;
  } catch {
    return undefined;
  }
};

export const youtubeEmbedUrl = (id: string): string =>
  `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`;

const SPOTIFY_KINDS = ['track', 'album', 'playlist', 'artist', 'show', 'episode'];

/** open.spotify.com/<kind>/<id> (also with an /intl-xx/ prefix) → its `spotify:<kind>:<id>` URI. */
export const spotifyUriOf = (url: string): string | undefined => {
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.endsWith('spotify.com')) return undefined;
    const [kind, id] = parsed.pathname.split('/').filter((part) => part && !part.startsWith('intl-'));
    if (!SPOTIFY_KINDS.includes(kind) || !id) return undefined;
    return `spotify:${kind}:${id}`;
  } catch {
    return undefined;
  }
};
