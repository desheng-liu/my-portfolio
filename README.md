# Desheng Liu · Portfolio

Personal site built with [Astro](https://astro.build). Fully static: no servers, no database, free to host.

## Develop

```bash
npm install
cp .env.example .env   # set PUBLIC_CONTACT_EMAIL
npm run dev            # http://localhost:4321
npm run build          # outputs ./dist
```

## Deploy (free)

Connect this repo to Cloudflare Pages, Netlify or Vercel with:

- Build command: `npm run build`
- Output directory: `dist`
- Environment variable: `PUBLIC_CONTACT_EMAIL`

All content lives in `src/pages/index.astro` (data at the top, styles and script in the same file).
