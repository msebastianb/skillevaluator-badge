// Local server for the SkillEvaluator badge generator: Fastify 5 + Vite in dev, static in prod.
// URL/status contract: GET /api/doc (204 when empty), PUT /api/doc (409 on stale rev, 400 on an
// invalid body), GET /api/history, POST /api/restore, GET /api/health.
// Deps: npm i fastify @fastify/static   (dev: npm i -D vite @vitejs/plugin-react)

import Fastify from 'fastify';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AGENT_INSTRUCTIONS } from './src/agent-instructions.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// DATA_DIR is an env var from day one so automated tests can run a second instance on a spare port
// with a throwaway data dir instead of touching the live document.
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, 'data');
const DOC_FILE = path.join(DATA_DIR, 'doc.json');
const HIST_DIR = path.join(DATA_DIR, 'history');
const PORT = Number(process.env.PORT || 8791);
const PROD = process.env.NODE_ENV === 'production';
const KEEP = 60;

const app = Fastify({ bodyLimit: 12 * 1024 * 1024, logger: false });

await fs.mkdir(DATA_DIR, { recursive: true });
await fs.mkdir(HIST_DIR, { recursive: true });

const stamp = () => new Date().toISOString().replace(/[:.]/g, '-');

async function readDoc() {
  try {
    return JSON.parse(await fs.readFile(DOC_FILE, 'utf8'));
  } catch {
    return null;
  }
}

async function pruneHistory() {
  const files = (await fs.readdir(HIST_DIR)).filter((f) => f.endsWith('.json')).sort();
  for (const f of files.slice(0, Math.max(0, files.length - KEEP))) {
    await fs.rm(path.join(HIST_DIR, f), { force: true }).catch(() => {});
  }
}

app.get('/api/doc', async (_req, reply) => {
  const doc = await readDoc();
  if (!doc) return reply.code(204).send();
  reply.header('Cache-Control', 'no-store');
  return doc;
});

// One writer at a time: the client sends the `rev` it loaded, the server stamps a new one and
// answers 409 when the disk copy is already ahead.
app.put('/api/doc', async (req, reply) => {
  const doc = req.body;
  if (!doc || !Array.isArray(doc.badges)) return reply.code(400).send({ error: 'doc non valido' });

  const current = await readDoc();
  const diskRev = current?.rev || 0;
  if (doc.rev && diskRev && doc.rev !== diskRev) {
    return reply.code(409).send({ error: 'conflitto', rev: diskRev, savedAt: current?.savedAt || null });
  }

  const next = { badges: doc.badges, rev: Date.now(), savedAt: new Date().toISOString() };
  const tmp = DOC_FILE + '.tmp';
  try {
    if (current && current.badges) {
      await fs
        .writeFile(path.join(HIST_DIR, `doc-${stamp()}.json`), JSON.stringify(current, null, 2), 'utf8')
        .catch(() => {});
    }
    await fs.writeFile(tmp, JSON.stringify(next, null, 2), 'utf8');
    await fs.rename(tmp, DOC_FILE); // atomic
    pruneHistory().catch(() => {});
    return { ok: true, rev: next.rev, badges: next.badges.length, savedAt: next.savedAt };
  } catch (err) {
    return reply.code(500).send({ error: String(err) });
  }
});

app.get('/api/history', async () => {
  try {
    const files = (await fs.readdir(HIST_DIR)).filter((f) => f.endsWith('.json')).sort().reverse();
    const out = [];
    for (const f of files.slice(0, 30)) {
      const s = await fs.stat(path.join(HIST_DIR, f));
      out.push({ file: f, size: s.size, at: s.mtime.toISOString() });
    }
    return out;
  } catch {
    return [];
  }
});

app.post('/api/restore', async (req, reply) => {
  const file = String(req.body?.file || '');
  if (!/^doc-[\w.-]+\.json$/.test(file)) return reply.code(400).send({ error: 'file non valido' });
  try {
    const doc = JSON.parse(await fs.readFile(path.join(HIST_DIR, file), 'utf8'));
    await fs
      .writeFile(path.join(HIST_DIR, `doc-${stamp()}-pre-restore.json`), await fs.readFile(DOC_FILE, 'utf8'), 'utf8')
      .catch(() => {});
    const next = { badges: doc.badges || [], rev: Date.now(), savedAt: new Date().toISOString() };
    await fs.writeFile(DOC_FILE, JSON.stringify(next, null, 2), 'utf8');
    return { ok: true, rev: next.rev, badges: next.badges.length, restored: file };
  } catch (err) {
    return reply.code(500).send({ error: String(err) });
  }
});

app.get('/api/health', async () => ({ ok: true }));

// Agent-facing documentation: /llms.txt (the llmstxt.org convention) and the same text on the API.
app.get('/llms.txt', async (_req, reply) => {
  reply.header('content-type', 'text/plain; charset=utf-8');
  return AGENT_INSTRUCTIONS;
});

app.get('/api/agent', async (_req, reply) => {
  reply.header('content-type', 'text/markdown; charset=utf-8');
  return AGENT_INSTRUCTIONS;
});

if (PROD) {
  await app.register((await import('@fastify/static')).default, { root: path.join(__dirname, 'dist') });
  app.setNotFoundHandler((req, reply) => {
    if (req.raw.url?.startsWith('/api/')) return reply.code(404).send({ error: 'not found' });
    return reply.sendFile('index.html');
  });
} else {
  // Vite as a NOT-FOUND handler, never as middie middleware: `use()` middlewares run before Fastify
  // routing and Vite's spa fallback would answer /api/* with index.html.
  const { createServer } = await import('vite');
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' });
  app.setNotFoundHandler((req, reply) => {
    if (req.raw.url?.startsWith('/api/')) return reply.code(404).send({ error: 'not found' });
    reply.hijack();
    vite.middlewares(req.raw, reply.raw, (err) => {
      if (reply.raw.writableEnded) return;
      if (err) {
        console.error('[vite]', err);
        reply.raw.statusCode = 500;
        return reply.raw.end('errore del server di sviluppo');
      }
      reply.raw.statusCode = 404;
      reply.raw.end('not found');
    });
  });
}

await app.listen({ port: PORT, host: '127.0.0.1' });
console.log(`skillevaluator-badge → http://localhost:${PORT}`);
console.log(`documento → ${DOC_FILE}`);
console.log(`storico    → ${HIST_DIR}`);
