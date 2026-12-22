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

- Dark neon night scene in 3D (three.js), driven by scroll. Magenta, cyan and violet light on near-black.
- The scene is in `src/scripts/scene.js`. Text panels and styles are in `src/pages/index.astro`.
- One typeface: Figtree, self-hosted. No eyebrow labels or section numbers.
- The signature is the basketball as the full stop after "Desheng", which is also the free-throw game.
- Text must stay readable over the scene at desktop, tablet and phone widths.
- Keep the reduced-motion mode and the plain-page fallback working.
- No stock imagery or emoji.

## Content notes

- Contact email defaults in the frontmatter and can be overridden with `PUBLIC_CONTACT_EMAIL` (see `.env.example`). `.env` is gitignored.
- Do not commit phone numbers or other private details.
- Keep descriptions of employer work general; avoid confidential specifics.
- Resume links currently point to a Google Drive copy.

## Workflow

- Work on a branch, open a pull request, merge to `main`. Cloudflare redeploys automatically on every push to `main`.
- Before finishing a change: run `npm run build` and check the page at desktop and phone widths.
