import { useEffect, useMemo, useRef, useState } from 'react';
import {
  badgeSvg,
  shieldsUrl,
  endpointJson,
  gradeColor,
  gradeName,
  NAMED,
  STYLES,
} from './badge.js';
import { parseReport, defaultMessage, formatScore } from './report.js';

const STORAGE_KEY = 'skillevaluator-badge:v1';
const SWATCHES = ['brightgreen', 'green', 'yellow', 'orange', 'red', 'blue', 'lightgrey'];

export default function App() {
  const [style, setStyle] = useState('flat');
  const [label, setLabel] = useState('SkillEvaluator');
  const [message, setMessage] = useState('A 100/100');
  const [color, setColor] = useState('#4c1');
  const [labelColor, setLabelColor] = useState('#555');
  const [link, setLink] = useState('https://github.com/NVIDIA/SkillEvaluator');
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [raw, setRaw] = useState('');
  const [tab, setTab] = useState('url');
  const [copied, setCopied] = useState('');
  const [badges, setBadges] = useState([]);

  const saveTimer = useRef(null);
  // Latest render's values and setters, so the WebMCP tools (registered once) never read stale state.
  const live = useRef({});
  live.current = {
    label, message, color, labelColor, style, link, report, badges,
    setLabel, setMessage, setColor, setStyle, saveBadge, loadReport, useBadge,
  };

  // Load the saved badges from localStorage. No server: the badge is generated in the browser.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      setBadges(raw ? JSON.parse(raw) : []);
    } catch {
      // localStorage unavailable (e.g. private mode): start with an empty list.
    }
  }, []);

  // WebMCP: publish this page's actions as tools an in-browser agent can discover and call, instead
  // of scraping the DOM. Feature-detected; the page works normally when the API is absent.
  useEffect(() => {
    const mc =
      (typeof document !== 'undefined' && document.modelContext) ||
      (typeof navigator !== 'undefined' && navigator.modelContext);
    if (!mc || typeof mc.registerTool !== 'function') return;
    const ac = new AbortController();
    const reg = (tool) => {
      try {
        // The signal unregisters the tool when the component unmounts (and keeps React StrictMode's
        // double-mount in dev from registering twice).
        mc.registerTool(tool, { signal: ac.signal });
      } catch (e) {
        console.warn('registerTool failed', tool.name, e);
      }
    };
    reg({
      name: 'get_badge_url',
      description:
        'Build the shields.io badge URL and Markdown line from a SkillEvaluator score and grade.',
      inputSchema: {
        type: 'object',
        properties: {
          score: { type: 'number', description: 'overall_score, 0-100' },
          grade: { type: 'string', description: 'letter grade A-F' },
          label: { type: 'string', description: 'left-hand text, defaults to SkillEvaluator' },
          link: { type: 'string', description: 'optional URL the badge links to' },
        },
        required: ['score', 'grade'],
      },
      annotations: { readOnlyHint: true },
      execute: async ({ score, grade, label, link }) => {
        const L = label || 'SkillEvaluator';
        const M = defaultMessage(grade, score);
        const url = shieldsUrl({ label: L, message: M, color: gradeColor(grade), style: 'flat' });
        const markdown = link ? `[![${L}](${url})](${link})` : `![${L}](${url})`;
        return { content: [{ type: 'text', text: JSON.stringify({ url, markdown }, null, 2) }] };
      },
    });
    reg({
      name: 'parse_report',
      description: 'Parse a SkillEvaluator JSON report into { skill, score, grade }.',
      inputSchema: {
        type: 'object',
        properties: { json: { type: 'string', description: 'the report JSON as text' } },
        required: ['json'],
      },
      annotations: { readOnlyHint: true },
      execute: async ({ json }) => ({
        content: [{ type: 'text', text: JSON.stringify(parseReport(json)) }],
      }),
    });
    reg({
      name: 'set_badge',
      description: 'Set the badge shown in the UI: label, message, color, style.',
      inputSchema: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          message: { type: 'string' },
          color: { type: 'string', description: 'named colour or #hex' },
          style: { type: 'string', description: 'flat | flat-square | plastic | for-the-badge | social' },
        },
      },
      execute: async (a) => {
        const c = live.current;
        if (a.label != null) c.setLabel(a.label);
        if (a.message != null) c.setMessage(a.message);
        if (a.color != null) c.setColor(a.color);
        if (a.style != null) c.setStyle(a.style);
        return { content: [{ type: 'text', text: 'badge updated' }] };
      },
    });
    reg({
      name: 'list_saved_badges',
      description: 'List the badges saved in this app.',
      inputSchema: { type: 'object', properties: {} },
      annotations: { readOnlyHint: true },
      execute: async () => ({
        content: [{ type: 'text', text: JSON.stringify(live.current.badges) }],
      }),
    });
    reg({
      name: 'save_current_badge',
      description: 'Save the badge currently shown in the UI.',
      inputSchema: { type: 'object', properties: {} },
      execute: async () => {
        live.current.saveBadge();
        return { content: [{ type: 'text', text: 'saved' }] };
      },
    });
    return () => ac.abort();
  }, []);

  // Debounced write to localStorage.
  function persist(nextBadges) {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextBadges));
      } catch {
        // localStorage unavailable (e.g. private mode): the list stays in memory.
      }
    }, 300);
  }

  const svg = useMemo(
    () => badgeSvg({ label, message, color, labelColor, style }),
    [label, message, color, labelColor, style],
  );

  const outputs = useMemo(() => {
    const url = shieldsUrl({ label, message, color, style });
    const linkWrap = (inner) => (link ? `[${inner}](${link})` : inner);
    return {
      url,
      markdown: linkWrap(`![${label}](${url})`),
      svgMarkdown: linkWrap(`![${label}](badge.svg)`),
      html: linkWrap(`<img alt="${label}" src="${url}">`),
      endpoint: endpointJson({ label, message, color }),
    };
  }, [label, message, color, style, link]);

  function loadReport(text) {
    try {
      const r = parseReport(text);
      setReport(r);
      setError('');
      setMessage(defaultMessage(r.grade, r.score));
      setColor(gradeColor(r.grade));
    } catch (e) {
      setError(e.message);
      setReport(null);
    }
  }

  async function onFile(file) {
    if (!file) return;
    const text = await file.text();
    setRaw(text);
    loadReport(text);
  }

  async function copy(text, key) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(''), 1400);
    } catch {
      setError('copia non riuscita');
    }
  }

  function downloadSvg() {
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'badge.svg';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function saveBadge() {
    const entry = {
      id: Date.now().toString(36),
      label,
      message,
      color,
      labelColor,
      style,
      link,
      skill: report?.skill || '',
      score: report?.score ?? null,
      grade: report?.grade || '',
      at: new Date().toISOString(),
    };
    const next = [entry, ...badges].slice(0, 50);
    setBadges(next);
    persist(next);
  }

  function removeBadge(id) {
    const next = badges.filter((b) => b.id !== id);
    setBadges(next);
    persist(next);
  }

  function useBadge(b) {
    setLabel(b.label);
    setMessage(b.message);
    setColor(b.color);
    setLabelColor(b.labelColor);
    setStyle(b.style);
    setLink(b.link || '');
  }

  const TABS = [
    ['url', 'shields.io URL'],
    ['markdown', 'Markdown'],
    ['svgMarkdown', 'Markdown (local SVG)'],
    ['html', 'HTML'],
    ['endpoint', 'Endpoint JSON'],
  ];

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="dot" />
          <h1>SkillEvaluator badge</h1>
        </div>
      </header>

      <main className="grid">
        {/* ---------------- left: inputs ---------------- */}
        <section className="col">
          <div className="card">
            <h2>1 · Load a report</h2>
            <p className="hint">
              Paste the JSON from <code>skillevaluator quality-check -r json</code> (or{' '}
              <code>validate</code>), or drop the file.
            </p>
            <div
              className="drop"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                onFile(e.dataTransfer.files?.[0]);
              }}
            >
              <textarea
                value={raw}
                onChange={(e) => setRaw(e.target.value)}
                placeholder='{ "quality_summary": [ { "overall_score": 100, "grade": "A", … } ] }'
                spellCheck={false}
              />
              <div className="row">
                <label className="file">
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={(e) => onFile(e.target.files?.[0])}
                  />
                  Choose file…
                </label>
                <button className="btn" onClick={() => loadReport(raw)} disabled={!raw.trim()}>
                  Parse
                </button>
              </div>
            </div>
            {error && <p className="err">{error}</p>}
            {report && (
              <div className="detected">
                <div>
                  <span className="k">skill</span>
                  <span className="v">{report.skill || '—'}</span>
                </div>
                <div>
                  <span className="k">score</span>
                  <span className="v">
                    {formatScore(report.score)}/100 · {report.grade}
                  </span>
                </div>
                <div>
                  <span className="k">type</span>
                  <span className="v">{report.skillType || '—'}</span>
                </div>
                <div>
                  <span className="k">status</span>
                  <span className="v">
                    {report.overallStatus || '—'} / {report.publication || '—'}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="card">
            <h2>2 · Badge</h2>
            <label className="field">
              <span>Label</span>
              <input value={label} onChange={(e) => setLabel(e.target.value)} />
            </label>
            <label className="field">
              <span>Message</span>
              <input value={message} onChange={(e) => setMessage(e.target.value)} />
            </label>
            <label className="field">
              <span>Link (optional)</span>
              <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" />
            </label>
            <div className="field">
              <span>Style</span>
              <div className="seg">
                {STYLES.map((s) => (
                  <button
                    key={s}
                    className={s === style ? 'on' : ''}
                    onClick={() => setStyle(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <span>Color</span>
              <div className="swatches">
                {SWATCHES.map((name) => (
                  <button
                    key={name}
                    type="button"
                    title={name}
                    aria-label={`Color ${name}`}
                    className={NAMED[name] === color.toLowerCase() ? 'sw on' : 'sw'}
                    style={{ '--c': NAMED[name] }}
                    onClick={() => setColor(NAMED[name])}
                  />
                ))}
                <label
                  className={`sw custom${
                    SWATCHES.every((n) => NAMED[n] !== color.toLowerCase()) ? ' on' : ''
                  }`}
                  title="Custom color"
                >
                  <input
                    type="color"
                    aria-label="Custom color"
                    value={/^#[0-9a-f]{6}$/i.test(color) ? color : '#4c1'}
                    onChange={(e) => setColor(e.target.value)}
                  />
                </label>
                <input
                  className="hex"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  spellCheck={false}
                  aria-label="Color hex value"
                />
              </div>
            </div>
            <div className="field">
              <span>Label color</span>
              <div className="swatches">
                {[
                  ['#555', 'Grey'],
                  ['#333', 'Charcoal'],
                ].map(([hex, name]) => (
                  <button
                    key={hex}
                    type="button"
                    title={name}
                    aria-label={`Label color ${name}`}
                    className={labelColor.toLowerCase() === hex ? 'sw on' : 'sw'}
                    style={{ '--c': hex }}
                    onClick={() => setLabelColor(hex)}
                  />
                ))}
                <label
                  className={`sw custom${
                    ['#555', '#333'].includes(labelColor.toLowerCase()) ? '' : ' on'
                  }`}
                  title="Custom label color"
                >
                  <input
                    type="color"
                    aria-label="Custom label color"
                    value={/^#[0-9a-f]{6}$/i.test(labelColor) ? labelColor : '#555'}
                    onChange={(e) => setLabelColor(e.target.value)}
                  />
                </label>
              </div>
            </div>
          </div>
        </section>

        {/* ---------------- right: preview + output ---------------- */}
        <section className="col">
          <div className="card preview-card">
            <h2>Preview</h2>
            <div className="preview" dangerouslySetInnerHTML={{ __html: svg }} />
            <div className="row">
              <button className="btn primary" onClick={saveBadge}>
                Save badge
              </button>
              <button className="btn" onClick={downloadSvg}>
                Download SVG
              </button>
            </div>
          </div>

          <div className="card">
            <h2>3 · Use it</h2>
            <div className="tabs">
              {TABS.map(([k, t]) => (
                <button key={k} className={k === tab ? 'on' : ''} onClick={() => setTab(k)}>
                  {t}
                </button>
              ))}
            </div>
            <pre className="out">{outputs[tab]}</pre>
            <div className="row">
              <button className="btn" onClick={() => copy(outputs[tab], tab)}>
                {copied === tab ? 'Copied ✓' : 'Copy'}
              </button>
              {tab === 'url' && (
                <a className="btn ghost" href={outputs.url} target="_blank" rel="noreferrer">
                  Open badge
                </a>
              )}
            </div>
            <p className="hint">
              The shields.io URL works in a README with no hosting. The local SVG is a file you commit
              next to the README. The endpoint JSON is what you serve later so shields.io renders it
              live.
            </p>
          </div>

          <div className="card">
            <h2>Saved badges ({badges.length})</h2>
            {badges.length === 0 && <p className="hint">Nothing saved yet.</p>}
            <ul className="saved">
              {badges.map((b) => (
                <li key={b.id}>
                  <span
                    className="mini"
                    dangerouslySetInnerHTML={{
                      __html: badgeSvg({
                        label: b.label,
                        message: b.message,
                        color: b.color,
                        labelColor: b.labelColor,
                        style: b.style,
                      }),
                    }}
                  />
                  <span className="meta">{b.skill || b.message}</span>
                  <button className="btn tiny" onClick={() => useBadge(b)}>
                    Load
                  </button>
                  <button
                    className="btn tiny"
                    onClick={() =>
                      copy(
                        (b.link ? `[![${b.label}](${shieldsUrl(b)})](${b.link})` : `![${b.label}](${shieldsUrl(b)})`),
                        b.id,
                      )
                    }
                  >
                    {copied === b.id ? '✓' : 'Copy'}
                  </button>
                  <button className="btn tiny danger" onClick={() => removeBadge(b.id)}>
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
    </div>
  );
}
