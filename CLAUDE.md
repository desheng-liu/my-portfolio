# Portfolio site

Desheng Liu's personal portfolio. A static, single-page Astro site hosted on Cloudflare (Workers static assets). No backend, database or API.

## Commands

- `npm install` — install dependencies
- `npm run dev` — dev server at http://localhost:4321
- `npm run build` — build to `dist/` (this is what Cloudflare runs)
- `npm run preview` — serve the built site locally

## Structure

- `src/pages/index.astro` is the whole site: data arrays in the frontmatter at the top (projects, roles, stack), then HTML, one global `<style>` block, and one inline `<script>` at the bottom.
- `wrangler.jsonc` tells Cloudflare to publish `dist/` as static assets.
- `public/` holds static files copied as-is (add `resume.pdf` here if hosting the resume on the site).

## Design rules

- Light, warm and editorial, inspired by Squarespace: warm off-white background (not pure white), near-black text, large light-weight sans type (Inter Tight) with italic serif accents (Instrument Serif) in a clay color, hairline dividers, pill buttons with arrows, lots of whitespace.
- Color: a soft multi-color palette (coral, sun, sage, sky, rose, lilac plus pale tints) defined as CSS variables. Use tinted section bands, chips and date pills for color; keep text near-black.
- Type-led: no stock imagery or emoji. Subtle motion only (line reveals, fades, slow glow). The one playful exception is the basketball free-throw minigame in the Outside of work section (canvas code at the bottom of `index.astro`; best streak is saved in localStorage).
- Tone: a personal "about me" site in first person, warm and plain. Not a sales pitch. Do not lead with impact statistics or metrics.
- Respect `prefers-reduced-motion` for any new animation.
- Keep it a single self-contained page unless there's a clear reason to split it.

## Content notes

- Contact email defaults in the frontmatter and can be overridden with `PUBLIC_CONTACT_EMAIL` (see `.env.example`). `.env` is gitignored.
- Do not commit phone numbers or other private details.
- Keep descriptions of employer work general; avoid confidential specifics.
- Resume links currently point to a Google Drive copy.

## Workflow

- Work on a branch, open a pull request, merge to `main`. Cloudflare redeploys automatically on every push to `main`.
- Before finishing a change: run `npm run build` and check the page at desktop and phone widths.
