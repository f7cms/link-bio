# LinkBioPage

A modern, fast, and minimalist "Link in Bio" page built with **Astro**, **Tailwind CSS v4**, **DaisyUI v5**, and **Bun**. 

**Live demo:** [f7cms.github.io/link-bio](https://f7cms.github.io/link-bio/)

This project is completely decoupled from `node/npm` ecosystems and strictly uses `bun` for dependency management and scripts. It integrates with **f7cms** for easy content management via local JSON collections and Zod schemas.

## Features
- **Ultra Fast Performance**: Built with Astro for static, zero-JS by default rendering.
- **Modern UI**: Styled with Tailwind CSS v4 and DaisyUI, featuring a sleek, muted dotted background and interactive micro-animations.
- **Responsive Design**: Flawlessly adapts to any screen size, complete with flexbox-constrained social media icons to prevent horizontal scrolling.
- **Content Collections**: Fully strongly-typed, Zod-validated JSON payload definitions for Profile data, Link cards, and Social networks.
- **Bun Native**: Exclusively managed via `bun.lock`, lightning-fast installs, and execution.
- **F7CMS Ready**: Includes a native `f7cms.config.json` schema allowing direct headless management of the JSON files.

## Prerequisites
- [Bun](https://bun.sh/) must be installed on your machine.

*Note: You do not need `npm` or `node`. Do not use them to prevent generating `package-lock.json`.*

## Installation

1. Clone this repository.
2. Install dependencies via Bun:

```bash
bun install
```

## Quick Start

### Development Server
Start the local Astro development server:

```bash
bun run dev
```

### Production Build
Generate a static production build into the `dist/` directory:

```bash
bun run build
```

Then preview the static build locally:

```bash
bun run preview
```

## Content Management (CMS)
All content driving the LinkBio page lives in `src/content/`.

- `src/content/profile/main.json`: Profile details (Avatar, Name, Bio, Verified flag).
- `src/content/links/links.json`: Array of your primary navigation links.
- `src/content/socials/socials.json`: Array of your social media platforms.

You can modify these locally or connect to **F7CMS** which automatically reads the structure from `f7cms.config.json` in the root folder.

## Styling & SVGs
- Social media icons natively use raw SVG strings injected dynamically via the `iconMap` in `src/components/SocialLinks.astro`.
- Base styles, backgrounds, and Tailwind CSS imports live in `src/styles/global.css`.
