# skillevaluator-badge

**Live:** https://msebastianb.github.io/skillevaluator-badge/

A static web app that turns a [SkillEvaluator](https://github.com/msebastianb/SkillEvaluator) report
into a **shields.io-style badge** for a README.

SkillEvaluator scores a skill but ships no badge — its docs leave *badge generation* to you, from the
`quality_summary` in the JSON report. This app does exactly that: paste the report, get a badge.

No backend: the badge is generated in the browser and the saved list lives in `localStorage`.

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
- **Saves badges** to a local list (`localStorage`), so a reload keeps them.

## For agents

The app tells agents how to use it:

- **WebMCP** — the page registers its actions as tools on `document.modelContext`
  (`get_badge_url`, `parse_report`, `set_badge`, `list_saved_badges`, `save_current_badge`), so an
  in-browser agent calls them instead of scraping the DOM. Feature-detected; the page works without it.
  Tools are unregistered on unmount via an `AbortSignal`.
- **`/llms.txt`** — the agent guide, per the [llmstxt.org](https://llmstxt.org) convention, advertised
  in the page head with `<link rel="describedby">` and `<link rel="alternate" type="text/markdown">`.
  It is a plain file in `public/`.

## Run it

```bash
npm install
npm run dev          # http://127.0.0.1:5173
```

Build a static bundle:

```bash
npm run build        # writes dist/
npm run preview      # serves dist/ at http://127.0.0.1:8791
```

`dist/` is fully static — drop it on any host (or open it from a folder; `base` is relative). Put it
at the repository root and `/llms.txt` is served next to `index.html`.

## Stack

Vite + React, nothing else. The badge logic is plain ES modules in `src/badge.js`; the report parser in
`src/report.js`; the UI and WebMCP registration in `src/App.jsx`.

## Layout

```
index.html           the page shell; declares the /llms.txt links in <head>
public/llms.txt      the agent guide (static)
src/badge.js         shields.io-compatible SVG renderer, URL builder, endpoint JSON
src/report.js        SkillEvaluator JSON report parser
src/App.jsx          the UI: load → configure → preview → copy/download, plus WebMCP registration
src/styles.css       the styles
```

## License

MIT
