// shields.io-compatible badge renderer, client-side.
// Text is measured with a canvas so the widths match what the browser actually draws.

const FONT_STACK = 'Verdana,"DejaVu Sans",sans-serif';

// shields.io named colours (subset that matters here) + the grade palette.
export const NAMED = {
  brightgreen: '#4c1',
  green: '#97ca00',
  yellowgreen: '#a4a61d',
  yellow: '#dfb317',
  orange: '#fe7d37',
  red: '#e05d44',
  blue: '#007ec6',
  lightgrey: '#9f9f9f',
  grey: '#555',
  gray: '#555',
  critical: '#e05d44',
  inactive: '#9f9f9f',
};

export const GRADE_COLOR = { A: '#4c1', B: '#97ca00', C: '#dfb317', D: '#fe7d37', F: '#e05d44' };
export const GRADE_NAME = { A: 'brightgreen', B: 'green', C: 'yellow', D: 'orange', F: 'red' };

export const STYLES = ['flat', 'flat-square', 'plastic', 'for-the-badge', 'social'];

let _ctx = null;
function ctx() {
  if (!_ctx) _ctx = document.createElement('canvas').getContext('2d');
  return _ctx;
}

function measure(text, { size = 11, weight = 'normal', letterSpacing = 0 } = {}) {
  const c = ctx();
  c.font = `${weight} ${size}px ${FONT_STACK}`;
  const w = c.measureText(text).width;
  return w + Math.max(0, text.length - 1) * letterSpacing;
}

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function resolveColor(c) {
  if (!c) return NAMED.lightgrey;
  return NAMED[c] || c;
}

export function gradeColor(grade) {
  return GRADE_COLOR[String(grade || '').trim().toUpperCase()] || NAMED.lightgrey;
}

export function gradeName(grade) {
  return GRADE_NAME[String(grade || '').trim().toUpperCase()] || 'lightgrey';
}

// Build a shields.io-compatible SVG badge string.
export function badgeSvg({
  label = '',
  message = '',
  color = '#4c1',
  labelColor = '#555',
  style = 'flat',
}) {
  const ftb = style === 'for-the-badge';
  const social = style === 'social';
  const size = ftb ? 10 : 11;
  const weight = ftb ? 'bold' : 'normal';
  const ls = ftb ? 1.5 : 0;
  const height = ftb ? 28 : 20;
  const baseline = ftb ? 18 : 14;
  const pad = 5;
  const rx = style === 'flat-square' ? 0 : social ? 10 : 3;

  const L = ftb ? label.toUpperCase() : label;
  const M = ftb ? message.toUpperCase() : message;

  const lw = Math.round(measure(L, { size, weight, letterSpacing: ls }) + 2 * pad);
  const mw = Math.round(measure(M, { size, weight, letterSpacing: ls }) + 2 * pad);
  const W = lw + mw;
  const lc = resolveColor(labelColor);
  const mc = resolveColor(color);

  const lx = lw / 2;
  const mx = lw + mw / 2;

  const p = [];
  p.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}" role="img" aria-label="${esc(
      label,
    )}: ${esc(message)}">`,
  );
  p.push(`<title>${esc(label)}: ${esc(message)}</title>`);
  if (style === 'plastic') {
    p.push(
      `<linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient>`,
    );
  }
  p.push(`<clipPath id="r"><rect width="${W}" height="${height}" rx="${rx}" fill="#fff"/></clipPath>`);
  p.push(`<g clip-path="url(#r)">`);
  p.push(`<rect width="${lw}" height="${height}" fill="${lc}"/>`);
  p.push(`<rect x="${lw}" width="${mw}" height="${height}" fill="${mc}"/>`);
  if (style === 'plastic') p.push(`<rect width="${W}" height="${height}" fill="url(#s)"/>`);
  p.push(`</g>`);
  p.push(
    `<g fill="#fff" text-anchor="middle" font-family="${FONT_STACK}" font-size="${size}"${
      ftb ? ' font-weight="bold"' : ''
    }${ls ? ` letter-spacing="${ls}"` : ''}>`,
  );
  p.push(`<text x="${lx}" y="${baseline}" fill="#010101" fill-opacity=".3">${esc(L)}</text>`);
  p.push(`<text x="${lx}" y="${baseline - 1}">${esc(L)}</text>`);
  p.push(`<text x="${mx}" y="${baseline}" fill="#010101" fill-opacity=".3">${esc(M)}</text>`);
  p.push(`<text x="${mx}" y="${baseline - 1}">${esc(M)}</text>`);
  p.push(`</g>`);
  p.push(`</svg>`);
  return p.join('');
}

// shields.io path escaping: space -> _, _ -> __, - -> --, everything else percent-encoded.
function shieldsEscape(s) {
  return String(s)
    .replace(/-/g, '--')
    .replace(/_/g, '__')
    .replace(/ /g, '_')
    .replace(/[^A-Za-z0-9_.\-]/g, (c) => encodeURIComponent(c));
}

// A live shields.io static-badge URL: works in a README with no hosting at all.
export function shieldsUrl({ label, message, color, style }) {
  const name = Object.entries(NAMED).find(([, hex]) => hex === resolveColor(color))?.[0];
  const col = name || String(resolveColor(color)).replace(/^#/, '');
  const q = style && style !== 'flat' ? `?style=${style}` : '';
  return `https://img.shields.io/badge/${shieldsEscape(label)}-${shieldsEscape(message)}-${col}${q}`;
}

// The JSON a shields.io endpoint badge consumes, for when the badge is hosted later.
export function endpointJson({ label, message, color }) {
  return JSON.stringify(
    { schemaVersion: 1, label, message, color: resolveColor(color) },
    null,
    2,
  );
}
