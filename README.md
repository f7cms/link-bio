# Link Bio

A link-in-bio page laid out as a bento grid: paste a link and it becomes a card. Built with **Astro** and **Bun**,
deployed to GitHub Pages.

**Live demo:** [f7cms.github.io/link-bio](https://f7cms.github.io/link-bio/)

## Features

- **Paste a link, get a card.** A YouTube link becomes a video, a Spotify link a player, a social profile a brand
  tile, a Google Maps link a map, an email address a copy button, any other link a card with its own preview picture.
- **Bento grid.** Five card sizes on a 4-column grid (8 on wide screens). Leave the size on Auto and each card picks
  one that fits.
- **Plays in place.** Videos and songs play inside the card. Nothing loads from YouTube or Spotify until the visitor
  presses play, so the page opens fast.
- **More card types:** a map from a place name, the latest video of a YouTube channel or post of a blog, text, section
  headings and pictures.
- **Tabs (optional).** Give cards a tab name and visitors can filter the grid ("Videos", "Music", ...).
- **One main button,** docked at the bottom of the screen on phones, under the bio on computers.
- **Light and dark mode,** following the visitor's device or fixed, with your own accent colour and background.
- **Fast and private.** A static page; link previews, cover art and the map are fetched once at build time and served
  from your own site as WebP.
- Editable in **F7CMS** through `f7cms.config.json`.

## Edit the content

Two JSON files in `src/content/` (or edit them in F7CMS):

**`profile.json`**

| Key | What |
| --- | --- |
| `name`, `bio`, `location` | Shown at the top of the page |
| `avatar` | Profile picture: `/images/...` from `public/`, or a full URL |
| `verified` | `true` shows the blue verified badge |
| `action` | The main button: `label` and `url`. Leave `label` empty for none |
| `theme` | `mode` (`auto`, `light`, `dark`), `accent` (a hex colour), `pattern` (`dots`, `grid`, `waves`, `none`) |

**`cards.json`**: `items`, one object per card, in order.

| Key | What |
| --- | --- |
| `url` | Usually all a card needs: the link it opens or plays, or an email address |
| `title`, `text` | Optional. Links, videos and Spotify cards read their title from the link when empty |
| `image` | A picture card, or a cover that replaces a link's preview |
| `type` | `auto` (default) or one of `link`, `social`, `image`, `youtube`, `spotify`, `map`, `text`, `heading`, `email`, `latest` |
| `size` | `auto` (default) or `1x1`, `2x1`, `2x2`, `4x1`, `4x2` (columns × rows) |
| `tab` | Optional tab name |

A few cards need their type spelled out:

```json
{ "type": "map", "text": "Kadıköy, Istanbul" }
{ "url": "https://maps.app.goo.gl/…" }
{ "type": "latest", "url": "https://www.youtube.com/@channel", "title": "Latest video" }
{ "title": "Listen & visit" }
```

A map card takes a place name, coordinates (`41.01, 28.97`) or a link copied from Google Maps; a Google Maps link
keeps its exact pin and opens as shared. The last one, a title with nothing else, is a section heading.

Social tiles show only the platform's logo. On a wider size, a `title` appears next to it.

A `latest` card updates when the site is rebuilt. The deploy workflow rebuilds once a day when the page has one.

## Updates

F7CMS tells you when a new version of this template is out and shows what changed (`CHANGELOG.md`). An update
replaces only the template's own files, listed under `template.files` in `f7cms.config.json`; your content and
pictures stay as they are. If you changed one of those files yourself, F7CMS shows it and leaves it alone unless you
choose otherwise. The update is built with your content on an `f7cms/update-*` branch first and goes live only if
that build works.

## Development

Requires [Bun](https://bun.sh/) and Node.js 22.12 or newer.

```bash
bun install
bun run dev       # http://localhost:4321
bun run build     # static site in dist/
```

The build fetches link previews, feeds and map tiles from the internet. A site that is down or blocks the request
never fails the build; that card just shows what you typed.

Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.

## License

MIT
