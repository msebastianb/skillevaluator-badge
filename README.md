# skillevaluator-badge

A local web app that turns a [SkillEvaluator](https://github.com/msebastianb/SkillEvaluator) report
into a **shields.io-style badge** for a README.

SkillEvaluator scores a skill but ships no badge — its docs leave *badge generation* to you, from the
`quality_summary` in the JSON report. This app does exactly that: paste the report, get a badge.

## What it does

- **Reads the report.** Paste the JSON from `skillevaluator quality-check -r json` (or `validate`), or
  drop the file. It extracts `quality_summary[0]` — skill name, `overall_score`, `grade` — and colours
  the badge by grade (A green → F red).
- **Renders a shields.io-compatible badge** in the five shields styles: `flat`, `flat-square`,
  `plastic`, `for-the-badge`, `social`. Text is measured with a canvas, so the widths match what the
  browser draws (within a pixel of shields.io).
- **Gives you the badge four ways:**
  - a **shields.io URL** — works in a README with no hosting at all;
  - **Markdown** for that URL;
  - a **local `badge.svg`** you commit next to the README (download button);
  - the **endpoint JSON** shields.io consumes, for when the badge is hosted and rendered live.
- **Saves badges** to a local list (persisted server-side), so a reload keeps them.

## Run it

```bash
npm install
npm run dev          # http://localhost:8791
```

Production:

```bash
npm run build
npm start            # NODE_ENV=production, serves dist/
```

`PORT` and `DATA_DIR` are env vars (defaults: `8791`, `./data`) so a second instance can run on a
spare port with a throwaway data dir.

## Stack

Vite + React on the front, Fastify 5 serving both the API and the app on one port (Vite in middleware
mode in dev, `dist/` in production). No build step for the badge logic — it is plain ES modules in
`src/badge.js`.

## Layout

```
server.mjs        Fastify: /api/doc (GET/PUT), /api/history, /api/restore, /api/health + Vite/static
src/badge.js      shields.io-compatible SVG renderer, URL builder, endpoint JSON
src/report.js     SkillEvaluator JSON report parser
src/App.jsx       the UI: load → configure → preview → copy/download
data/doc.json     saved badges (gitignored; user state)
```

## API contract

`GET /api/doc` → `{ badges, rev, savedAt }`, or `204` when empty.
`PUT /api/doc` → `409` on a stale `rev`, `400` on a body without `badges`.
`GET /api/history`, `POST /api/restore`, `GET /api/health`.

## License

MIT
