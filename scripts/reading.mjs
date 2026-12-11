#!/usr/bin/env node
/* Fills in reading notes and builds the files that go with them.
 *
 *   node scripts/reading.mjs            fill in missing fields, then build
 *   node scripts/reading.mjs --no-ai    only add dates and build (no Claude calls)
 *
 * For every "## …" note in reading.md it:
 *   1. adds today's date if the note has none;
 *   2. asks Claude (the `claude` command, logged in on this Mac) for whatever is missing:
 *      the source link, the author line, the kind (paper/blog/…), topic tags and a one-line TL;DR.
 *      If the heading is just a URL, Claude also supplies the real title.
 *      Fields you wrote yourself are never changed. Write "tldr: -" to keep a field empty.
 *   3. writes feed.xml (RSS) and reading/<id>/index.html, a small page per note that gives shared
 *      links a proper preview and then forwards to reading.html#<id>.
 *
 * The 23:00 auto-publish job runs this before it commits.
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://yhli-ml.github.io';
const MD = join(ROOT, 'reading.md');
const PAGES = join(ROOT, 'reading');
const KINDS = ['paper', 'blog', 'book', 'talk', 'video', 'podcast', 'repo', 'thread', 'website', 'course', 'other'];
const FIELDS = ['date', 'kind', 'by', 'link', 'tags', 'tldr']; // written in this order
const META = /^(date|kind|type|by|link|tags|tldr)\s*:\s*(.*)$/i;
const URL_LINE = /^<?(https?:\/\/\S+?)>?$/i;
const noAI = process.argv.includes('--no-ai');

/* ───────── parsing (keep slug() identical to reading.js) ───────── */
const slug = s => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 80) || 'entry';

function parse(text) {
  text = text.replace(/\r\n?/g, '\n');
  // Find "## " headings outside HTML comments (the template in the top comment must not count).
  const masked = text.replace(/<!--[\s\S]*?-->/g, m => m.replace(/[^\n]/g, ' '));
  const starts = [...masked.matchAll(/^## +/gm)].map(m => m.index);
  const preamble = starts.length ? text.slice(0, starts[0]) : text;
  const seen = {};
  const notes = starts.map((start, i) => {
    const lines = text.slice(start, starts[i + 1] ?? text.length).split('\n');
    const title = lines.shift().replace(/^## +/, '').trim();
    const meta = {};
    while (lines.length) {
      const l = lines[0].trim();
      let m;
      if (l === '') lines.shift();
      else if ((m = META.exec(l))) { lines.shift(); meta[m[1].toLowerCase() === 'type' ? 'kind' : m[1].toLowerCase()] = m[2].trim(); }
      else if (!meta.link && (m = URL_LINE.exec(l))) { lines.shift(); meta.link = m[1]; }
      else break;
    }
    return { title, meta, body: lines.join('\n').trim(), order: i };
  });
  notes.forEach(n => {
    n.id = slug(n.title);
    seen[n.id] = (seen[n.id] || 0) + 1;
    if (seen[n.id] > 1) n.id += '-' + seen[n.id];
  });
  return { preamble, notes };
}

function serialize({ preamble, notes }) {
  return preamble.replace(/\s*$/, '\n\n') + notes.map(n => {
    const meta = FIELDS.filter(k => n.meta[k]).map(k => `${k}: ${n.meta[k]}`).join('\n');
    return `## ${n.title}\n${meta}${meta ? '\n' : ''}\n${n.body}`.trimEnd() + '\n';
  }).join('\n');
}

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const tagsOf = n => (n.meta.tags || '').split(',').map(t => t.trim().toLowerCase()).filter(t => t && t !== '-');
const isUrl = s => /^https?:\/\//i.test(s);

/* ───────── Claude ───────── */
const SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Title of the work. Only used when the note heading is a bare URL.' },
    link: { type: 'string', description: 'Canonical URL of the source, or "" if not found with confidence.' },
    by: { type: 'string', description: 'Short author line, e.g. "Huang et al., NeurIPS 2026" or "Rich Sutton, 2019".' },
    kind: { type: 'string', enum: KINDS },
    tags: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 3 },
    tldr: { type: 'string', description: 'One sentence, at most 25 words.' }
  },
  required: ['title', 'link', 'by', 'kind', 'tags', 'tldr'],
  additionalProperties: false
};

function prompt(n, vocab) {
  const known = FIELDS.filter(k => k !== 'date' && n.meta[k]).map(k => `${k}: ${n.meta[k]}`).join('\n') || '(none)';
  return `You are filling in metadata for one entry in a researcher's public reading log (machine learning, AI safety, trustworthy ML).

Heading: ${n.title}
Fields already written by the author (keep them as they are; they are context):
${known}

The author's note:
"""
${n.body.slice(0, 6000) || '(no note yet)'}
"""

Return:
- title: the work's real title if the heading is a bare URL; otherwise repeat the heading.
- link: the canonical source URL. If none is given, search the web. For papers prefer the arXiv abstract page (https://arxiv.org/abs/…) or the official proceedings page; for posts, the original post. Return "" rather than guess.
- by: a short author line: "Surname et al., Venue Year" for papers with 3+ authors, "A and B, Year", or the person/organisation for posts.
- kind: what the source is. If it is several things (a paper with a blog post), pick what the link points to.
- tags: 1-3 short lowercase topic tags naming what the work is about (e.g. "transformers", "ai alignment"), not what kind of thing it is. Existing tags: ${vocab.length ? vocab.join(', ') : '(none yet)'}. Use an existing tag only when it accurately describes the work, so that spelling stays consistent; never pick a loosely related existing tag just to avoid a new one.
- tldr: one sentence of at most 25 words, in the same language as the note, that a reader can skim in a list. Say what the work shows and, if the note has one, the author's own takeaway, stated directly (no "the author thinks"). Never invent opinions the note does not contain. If there is no note, just summarise the work.`;
}

let aiOff = noAI ? 'turned off with --no-ai' : '';

function askClaude(n, vocab) {
  return new Promise(resolve => {
    const args = ['-p', prompt(n, vocab), '--model', 'sonnet',
      '--tools', 'WebSearch', 'WebFetch', '--allowedTools', 'WebSearch', 'WebFetch',
      '--strict-mcp-config', '--no-session-persistence', '--output-format', 'stream-json', '--verbose',
      '--json-schema', JSON.stringify(SCHEMA)];
    execFile('claude', args, { cwd: tmpdir(), timeout: 300_000, maxBuffer: 1 << 24 }, (err, stdout) => {
      if (err && err.code === 'ENOENT') { aiOff = 'the `claude` command was not found'; return resolve(null); }
      // stream-json: one JSON message per line; the last "result" message is the answer.
      const msgs = String(stdout).split('\n').map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
      const out = msgs.filter(m => m.type === 'result').pop();
      if (process.env.READING_DEBUG) msgs.filter(m => m.type === 'assistant').forEach(m => m.message.content
        .filter(c => c.type === 'tool_use').forEach(c => console.warn('    tool', c.name, JSON.stringify(c.input).slice(0, 400))));
      if (!out) { console.warn(`  could not read Claude's answer for "${n.title}"`); return resolve(null); }
      if (out.is_error) {
        if (/log ?in/i.test(out.result || '')) aiOff = 'Claude is not logged in (run: claude auth login)';
        else console.warn(`  Claude failed on "${n.title}": ${out.result || out.subtype || ''} ${JSON.stringify(out.errors || out.permission_denials || '')}`.trim());
        return resolve(null);
      }
      let data = out.structured_output;
      if (!data) try { data = JSON.parse(String(out.result).replace(/^```(json)?|```$/g, '')); } catch {}
      resolve(data && typeof data === 'object' ? data : null);
    });
  });
}

const clean = s => String(s || '').replace(/\s+/g, ' ').trim();

async function enrich(notes) {
  const vocab = new Map();
  notes.forEach(n => tagsOf(n).forEach(t => vocab.set(t, (vocab.get(t) || 0) + 1)));
  const changed = new Set();
  for (const n of notes) {
    if (!n.meta.date) { n.meta.date = today(); changed.add(n); }
    const missing = ['kind', 'by', 'link', 'tags', 'tldr'].filter(k => !n.meta[k]);
    if (!missing.length && !isUrl(n.title)) continue;
    if (aiOff) continue;
    console.log(`  asking Claude about "${n.title}" (missing: ${missing.join(', ') || 'title'})`);
    const vocabList = [...vocab.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
    const r = (await askClaude(n, vocabList)) || (!aiOff && await askClaude(n, vocabList));
    if (!r) continue;
    if (isUrl(n.title) && clean(r.title)) { if (!n.meta.link) n.meta.link = n.title; n.title = clean(r.title); }
    if (!n.meta.link && isUrl(clean(r.link))) n.meta.link = clean(r.link);
    if (!n.meta.by && clean(r.by)) n.meta.by = clean(r.by);
    if (!n.meta.kind && KINDS.includes(r.kind)) n.meta.kind = r.kind;
    if (!n.meta.tags && Array.isArray(r.tags) && r.tags.length) {
      const tags = [...new Set(r.tags.map(t => clean(t).toLowerCase().replace(/,/g, '')).filter(Boolean))].slice(0, 3);
      n.meta.tags = tags.join(', ');
      tags.forEach(t => vocab.set(t, (vocab.get(t) || 0) + 1));
    }
    if (!n.meta.tldr && clean(r.tldr)) n.meta.tldr = clean(r.tldr);
    changed.add(n);
  }
  if (aiOff) console.log(`  skipped the Claude step: ${aiOff}`);
  return changed.size;
}

/* ───────── outputs ───────── */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const val = s => (s && s !== '-' ? s : '');
const plain = s => s.replace(/<!--[\s\S]*?-->/g, '').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`>#]/g, '').replace(/\s+/g, ' ').trim();
const describe = n => val(n.meta.tldr) || plain(n.body).slice(0, 200) || val(n.meta.by) || 'A reading note by Yuhang Li.';
const noteUrl = n => `${SITE}/reading.html#${encodeURIComponent(n.id)}`;

// Just enough Markdown for feed readers: paragraphs, links, bold, italics, code.
function miniMd(s) {
  const inline = t => esc(t)
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
  return s.replace(/<!--[\s\S]*?-->/g, '').split(/\n{2,}/).filter(p => p.trim())
    .map(p => `<p>${inline(p.trim()).replace(/\n/g, '<br>')}</p>`).join('\n');
}

function feed(notes) {
  const dated = notes.filter(n => n.meta.date).sort((a, b) => b.meta.date.localeCompare(a.meta.date) || a.order - b.order).slice(0, 40);
  const rfc = d => new Date(`${d}T12:00:00+09:00`).toUTCString();
  const items = dated.map(n => {
    const head = [val(n.meta.tldr) && `<p><em>${esc(n.meta.tldr)}</em></p>`,
      (val(n.meta.by) || isUrl(val(n.meta.link))) && `<p>${esc(val(n.meta.by))}${isUrl(val(n.meta.link)) ? ` · <a href="${esc(n.meta.link)}">source</a>` : ''}</p>`]
      .filter(Boolean).join('\n');
    return `    <item>
      <title>${esc(n.title)}</title>
      <link>${esc(noteUrl(n))}</link>
      <guid isPermaLink="false">reading:${esc(n.id)}</guid>
      <pubDate>${rfc(n.meta.date)}</pubDate>
${tagsOf(n).map(t => `      <category>${esc(t)}</category>`).join('\n')}
      <description><![CDATA[${head}\n${miniMd(n.body)}]]></description>
    </item>`.replace(/\n\n/g, '\n');
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generated by scripts/reading.mjs from reading.md. Do not edit by hand. -->
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Yuhang Li · reading</title>
    <link>${SITE}/reading.html</link>
    <atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml"/>
    <description>Papers, posts and books Yuhang Li has read, with a few thoughts on each.</description>
    <language>en</language>
${items}
  </channel>
</rss>
`;
}

const MARK = '<!-- generated by scripts/reading.mjs -->';
function sharePage(n) {
  const target = `../../reading.html#${encodeURIComponent(n.id)}`;
  const desc = describe(n);
  return `<!doctype html>
${MARK}
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${esc(n.title)} · Yuhang Li</title>
  <meta name="description" content="${esc(desc)}">
  <link rel="canonical" href="${esc(noteUrl(n))}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Yuhang Li · reading">
  <meta property="og:title" content="${esc(n.title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:url" content="${SITE}/reading/${encodeURIComponent(n.id)}/">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="${esc(n.title)}">
  <meta name="twitter:description" content="${esc(desc)}">
  <meta http-equiv="refresh" content="0; url=${esc(target)}">
  <script>location.replace(${JSON.stringify(target)});</script>
</head>
<body><p><a href="${esc(target)}">${esc(n.title)}</a></p></body>
</html>
`;
}

function writePages(notes) {
  mkdirSync(PAGES, { recursive: true });
  const keep = new Set(notes.map(n => n.id));
  for (const d of readdirSync(PAGES, { withFileTypes: true })) {
    const f = join(PAGES, d.name, 'index.html');
    if (d.isDirectory() && !keep.has(d.name) && existsSync(f) && readFileSync(f, 'utf8').includes(MARK)) {
      rmSync(join(PAGES, d.name), { recursive: true });
    }
  }
  for (const n of notes) {
    mkdirSync(join(PAGES, n.id), { recursive: true });
    writeIfChanged(join(PAGES, n.id, 'index.html'), sharePage(n));
  }
}

function writeIfChanged(file, text) {
  if (existsSync(file) && readFileSync(file, 'utf8') === text) return false;
  writeFileSync(file, text);
  return true;
}

/* ───────── main ───────── */
const doc = parse(readFileSync(MD, 'utf8'));
console.log(`reading.md: ${doc.notes.length} notes`);
const changed = await enrich(doc.notes);
// Titles may have changed (URL headings), so recompute ids before building.
const fresh = parse(serialize(doc));
if (writeIfChanged(MD, serialize(fresh))) console.log(`  updated reading.md (${changed} note${changed === 1 ? '' : 's'} filled in)`);
writeIfChanged(join(ROOT, 'feed.xml'), feed(fresh.notes));
writePages(fresh.notes);
console.log('  built feed.xml and reading/<id>/ share pages');
