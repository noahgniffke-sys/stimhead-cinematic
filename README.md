# STIMHEAD — cinematic marketing site

Scroll-driven 3D launch page for the STIMHEAD app. Built from the Claude Design
handoff (`stimhead.html`). Vanilla HTML/CSS/JS with Three.js — no build step.

## Run locally

It's a static site. Serve the folder with anything:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

(Open via a server, not `file://` — the hero uses ES module `import()` for fonts
and post-processing, which the browser blocks on the file protocol.)

## Files

- `index.html` — markup + the two config blocks (see below)
- `styles.css` — all styling
- `hero.js` — the scroll-driven Three.js hero (brain → wordmark spin → can chamber → door)
- `site.js` — scroll progress, counter, phone parallax, fade-ups, smooth scroll, cursor glow

## Configure (edit `index.html`, top of `<body>`)

Two `<script>` blocks are the single source of truth for everything dynamic:

- `window.STIMHEAD_APP_STORE_URL` — paste the real App Store link; every "Download"
  CTA on the page picks it up. **Currently a placeholder** (`id000000000`).
- `window.STIMHEAD_STATS` — downloads, rating, reviews, drinks, tiers, scan time.
  Every `[data-stat]` slot on the page fills from here.

## Runtime dependencies (CDN, pinned)

Three.js r0.160.0, ESM add-ons (FontLoader/TextGeometry/post-FX) from unpkg & esm.sh,
Lenis smooth-scroll, and Google Fonts. Each optional piece (post-FX, Lenis, fonts)
fails silently and falls back to a plain render / native scroll if its CDN is
unreachable.

## Deploy

Drop the folder on any static host (Vercel, Netlify, GitHub Pages, S3). No build.
