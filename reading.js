/* Reading page: loads notes from reading.md and renders them.
 *
 * The shortest note in reading.md is a heading plus your thoughts:
 *
 *   ## Title of the thing (or just its URL)
 *   Your thoughts in Markdown…
 *
 * scripts/reading.mjs (run by the 23:00 auto-publish) then adds the lines below the heading:
 *   date, kind, by, link, tags, tldr. Anything you write yourself is kept.
 */
(() => {
  'use strict';

  /* Comments and reactions use giscus (https://giscus.app), backed by this repo's GitHub Discussions. */
  const GISCUS = {
    repo: 'yhli-ml/yhli-ml.github.io',
    repoId: 'R_kgDOVl_QXA',
    category: 'Announcements',
    categoryId: 'DIC_kwDOVl_QXM4DNNFi'
  };

  const $ = id => document.getElementById(id);
  const list = $('rList'), empty = $('rEmpty'), search = $('rSearch'), chips = $('rChips');
  const META = /^(date|kind|type|by|link|tags|tldr)\s*:\s*(.*)$/i;
  const URL_LINE = /^<?(https?:\/\/\S+?)>?$/i;

  let entries = [];
  let goal = 3;
  let filter = 'all', query = '', allTags = false;
  const TOP_TAGS = 10;

  /* ───────── parsing (keep slug() identical to scripts/reading.mjs) ───────── */
  const slug = s => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 80) || 'entry';
  const val = s => (s && s !== '-' ? s : '');

  function parseDate(s) {
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec((s || '').trim());
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }

  function parse(md) {
    md = md.replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->/g, '');
    const [preamble, ...blocks] = md.split(/^## +/m);
    const g = /^weekly[ -]goal\s*:\s*(\d+)/im.exec(preamble);
    if (g && +g[1] > 0) goal = +g[1];
    const seen = {};
    return blocks.map((block, i) => {
      const lines = block.split('\n');
      const title = lines.shift().trim();
      const meta = {};
      while (lines.length) {
        const l = lines[0].trim();
        let m;
        if (l === '') lines.shift();
        else if ((m = META.exec(l))) { lines.shift(); meta[m[1].toLowerCase() === 'type' ? 'kind' : m[1].toLowerCase()] = m[2].trim(); }
        else if (!meta.link && (m = URL_LINE.exec(l))) { lines.shift(); meta.link = m[1]; }
        else break;
      }
      let id = slug(title);
      seen[id] = (seen[id] || 0) + 1;
      if (seen[id] > 1) id += '-' + seen[id];
      return {
        id, title, order: i,
        date: parseDate(meta.date),
        kind: val(meta.kind).toLowerCase(),
        tags: val(meta.tags).split(',').map(t => t.trim().toLowerCase()).filter(Boolean),
        tldr: val(meta.tldr), by: val(meta.by), link: val(meta.link),
        body: lines.join('\n').trim()
      };
    }).filter(e => e.title)
      .sort((a, b) => (b.date || 0) - (a.date || 0) || a.order - b.order);
  }

  /* ───────── helpers ───────── */
  const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Join soft line breaks between CJK characters, so wrapped Chinese text gets no stray spaces.
  const CJK = '⺀-鿿豈-﫿＀-￯';
  const joinCJK = s => s.replace(new RegExp(`([${CJK}])\\n[ \\t]*(?=[${CJK}])`, 'g'), '$1');
  const md = s => window.marked
    ? window.marked.parse(joinCJK(s))
    : s.split(/\n{2,}/).map(p => `<p>${esc(p)}</p>`).join('');
  const fmt = d => d ? d.toLocaleDateString('en', { year: 'numeric', month: 'short', day: 'numeric' }) : '';
  const dayKey = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const weekStart = d => { const w = new Date(d.getFullYear(), d.getMonth(), d.getDate()); w.setDate(w.getDate() - w.getDay()); return w; };
  const safeUrl = u => /^https?:\/\//i.test(u) ? u : '';
  const shareUrl = e => new URL(`reading/${encodeURIComponent(e.id)}/`, location.href).href;
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  function related(e) {
    if (!e.tags.length) return [];
    return entries
      .filter(o => o !== e)
      .map(o => ({ o, n: o.tags.filter(t => e.tags.includes(t)).length }))
      .filter(x => x.n > 0)
      .sort((a, b) => b.n - a.n || (b.o.date || 0) - (a.o.date || 0))
      .slice(0, 3).map(x => x.o);
  }

  /* ───────── rendering ───────── */
  function renderList() {
    const q = query.toLowerCase();
    const shown = entries.filter(e =>
      (filter === 'all' || e.tags.includes(filter)) &&
      (!q || [e.title, e.body, e.by, e.tldr, e.tags.join(' ')].some(s => s.toLowerCase().includes(q))));

    list.innerHTML = shown.map(e => {
      const url = safeUrl(e.link);
      const rel = related(e);
      return `
      <details class="r-item" id="${esc(e.id)}">
        <summary>
          <span class="r-head">
            <span class="r-title">${esc(e.title)}</span>
            ${e.tldr ? `<span class="r-tldr">${esc(e.tldr)}</span>` : ''}
          </span>
          <span class="r-date">${fmt(e.date)}</span>
          <span class="r-plus" aria-hidden="true"></span>
        </summary>
        <div class="r-body">
          <p class="r-meta">
            ${e.kind ? `<span class="hl">${esc(e.kind)}</span>` : ''}
            ${e.by ? `<span>${esc(e.by)}</span>` : ''}
            ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">open ↗</a>` : ''}
            <span class="r-actions">
              <button type="button" class="r-share" data-id="${esc(e.id)}" title="Copy a link that previews nicely when shared">share</button>
              <a class="r-anchor" href="#${esc(e.id)}" title="Link to this note">#</a>
            </span>
          </p>
          ${e.tags.length ? `<p class="r-tags">${e.tags.map(t => `<button type="button" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</p>` : ''}
          ${md(e.body)}
          ${rel.length ? `<div class="r-related"><span class="label">related</span>${rel.map(o =>
            `<a href="#${esc(o.id)}">${esc(o.title)}</a>`).join('')}</div>` : ''}
          <div class="r-comments" data-term="${esc(e.title)}"></div>
        </div>
      </details>`;
    }).join('');

    empty.hidden = shown.length > 0;
    empty.textContent = entries.length ? 'Nothing matches that search.' : 'No notes yet. The first ones are on their way.';
  }

  function renderChips() {
    const counts = {};
    entries.forEach(e => e.tags.forEach(t => { counts[t] = (counts[t] || 0) + 1; }));
    const tags = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));
    if (filter !== 'all' && !counts[filter]) filter = 'all';
    const shown = allTags ? tags : tags.filter((t, i) => i < TOP_TAGS || t === filter);
    const hidden = tags.length - shown.length;
    chips.innerHTML = [`<button type="button" data-t="all" class="${filter === 'all' ? 'on' : ''}">all <span>${entries.length}</span></button>`,
      ...shown.map(t => `<button type="button" data-t="${esc(t)}" class="${t === filter ? 'on' : ''}">${esc(t)} <span>${counts[t]}</span></button>`),
      hidden > 0 ? `<button type="button" class="more" data-more="1">+${hidden} more</button>` :
        allTags && tags.length > TOP_TAGS ? `<button type="button" class="more" data-more="0">fewer</button>` : ''
    ].join('');
  }

  function renderStats() {
    const now = new Date();
    const dated = entries.filter(e => e.date);
    const days = new Set(dated.map(e => dayKey(e.date)));
    const perWeek = {};
    dated.forEach(e => { const k = dayKey(weekStart(e.date)); perWeek[k] = (perWeek[k] || 0) + 1; });

    const thisWeek = perWeek[dayKey(weekStart(now))] || 0;
    $('rTotal').textContent = entries.length;
    $('rDays').textContent = days.size;
    $('rWeek').innerHTML = `${thisWeek} / ${goal} <span class="r-dots" aria-hidden="true">${
      Array.from({ length: Math.max(goal, thisWeek) }, (_, i) => `<i class="${i < thisWeek ? 'on' : ''}"></i>`).join('')}</span>`;

    // Weeks in a row that met the goal. The current week counts once it is met; until then it is not a break.
    let streak = 0;
    const w = weekStart(now);
    if ((perWeek[dayKey(w)] || 0) < goal) w.setDate(w.getDate() - 7);
    while ((perWeek[dayKey(w)] || 0) >= goal) { streak++; w.setDate(w.getDate() - 7); }
    const left = goal - thisWeek;
    $('rStreak').textContent = `${plural(days.size, 'active day')} · ${streak ? `goal met ${plural(streak, 'week')} in a row` : 'weekly goal: ' + goal}` +
      (left > 0 ? ` · ${left} more this week` : ' · this week done ✓');
  }

  function renderHeat() {
    const counts = {};
    entries.forEach(e => { if (e.date) counts[dayKey(e.date)] = (counts[dayKey(e.date)] || 0) + 1; });

    const today = new Date(); today.setHours(0, 0, 0, 0);
    const start = new Date(today);
    start.setDate(start.getDate() - 7 * 52 - today.getDay()); // 53 columns, weeks start on Sunday

    const cells = [], months = [];
    let lastMonth = -1;
    for (let w = 0; w < 53; w++) {
      for (let r = 0; r < 7; r++) {
        const d = new Date(start); d.setDate(start.getDate() + w * 7 + r);
        if (r === 0 && d.getMonth() !== lastMonth && d.getDate() <= 7) {
          months.push(`<span style="grid-column:${w + 1}">${d.toLocaleDateString('en', { month: 'short' })}</span>`);
          lastMonth = d.getMonth();
        }
        if (d > today) { cells.push(`<i class="future" style="grid-column:${w + 1};grid-row:${r + 2}"></i>`); continue; }
        const n = counts[dayKey(d)] || 0;
        const lvl = n === 0 ? 0 : n === 1 ? 1 : n === 2 ? 2 : 3;
        cells.push(`<i class="l${lvl}" style="grid-column:${w + 1};grid-row:${r + 2}" title="${fmt(d)}: ${n} entr${n === 1 ? 'y' : 'ies'}"></i>`);
      }
    }
    const heat = $('rHeat');
    heat.innerHTML = months.join('') + cells.join('');
    const scroller = heat.parentElement;
    scroller.scrollLeft = scroller.scrollWidth;
  }

  /* ───────── comments (giscus) ───────── */
  const isDark = () => {
    const t = document.documentElement.dataset.theme;
    return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  };
  const giscusTheme = () => (isDark() ? 'noborder_dark' : 'noborder_light');

  function loadComments(box) {
    if (!box || box.dataset.loaded) return;
    box.dataset.loaded = '1';
    const s = document.createElement('script');
    s.src = 'https://giscus.app/client.js';
    s.async = true;
    s.crossOrigin = 'anonymous';
    Object.entries({
      repo: GISCUS.repo, 'repo-id': GISCUS.repoId, category: GISCUS.category, 'category-id': GISCUS.categoryId,
      mapping: 'specific', term: box.dataset.term, strict: '1', 'reactions-enabled': '1', 'emit-metadata': '0',
      'input-position': 'top', theme: giscusTheme(), lang: 'en', loading: 'lazy'
    }).forEach(([k, v]) => s.setAttribute('data-' + k, v));
    box.appendChild(s);
  }

  function syncGiscusTheme() {
    document.querySelectorAll('iframe.giscus-frame').forEach(f =>
      f.contentWindow.postMessage({ giscus: { setConfig: { theme: giscusTheme() } } }, 'https://giscus.app'));
  }

  function openHash() {
    const id = decodeURIComponent(location.hash.slice(1));
    const el = id && document.getElementById(id);
    if (el && el.classList.contains('r-item')) {
      el.open = true;
      el.scrollIntoView({ block: 'start' });
    }
  }

  function setFilter(t) {
    filter = t; renderChips(); renderList();
  }

  /* ───────── events ───────── */
  search.addEventListener('input', () => { query = search.value.trim(); renderList(); });
  chips.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.more) { allTags = b.dataset.more === '1'; renderChips(); } else setFilter(b.dataset.t);
  });
  list.addEventListener('toggle', e => {
    if (e.target.open) loadComments(e.target.querySelector('.r-comments'));
  }, true);
  list.addEventListener('click', e => {
    const tag = e.target.closest('.r-tags button');
    if (tag) { setFilter(tag.dataset.t); list.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const share = e.target.closest('.r-share');
    if (share) {
      const entry = entries.find(x => x.id === share.dataset.id);
      const url = shareUrl(entry);
      const done = () => { share.textContent = 'link copied'; setTimeout(() => { share.textContent = 'share'; }, 1600); };
      if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ title: entry.title, url }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, () => prompt('Copy this link:', url));
      else prompt('Copy this link:', url);
    }
  });
  $('rRandom').addEventListener('click', () => {
    if (!entries.length) return;
    filter = 'all'; query = ''; search.value = '';
    renderChips(); renderList();
    const e = entries[Math.floor(Math.random() * entries.length)];
    list.querySelectorAll('.r-item[open]').forEach(d => { d.open = false; });
    const el = document.getElementById(e.id);
    el.open = true;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  $('rSuggestBtn').addEventListener('click', ev => {
    ev.currentTarget.hidden = true;
    loadComments($('rSuggest'));
  });
  $('themeToggle').addEventListener('click', () => setTimeout(syncGiscusTheme, 0));
  window.addEventListener('hashchange', openHash);

  /* ───────── load ───────── */
  fetch('reading.md', { cache: 'no-cache' })
    .then(r => {
      if (!r.ok) throw new Error(r.status);
      const lm = new Date(r.headers.get('Last-Modified'));
      const upd = $('updated');
      if (upd && !isNaN(lm)) upd.textContent = lm.toLocaleDateString('en', { month: 'short', year: 'numeric' });
      return r.text();
    })
    .then(text => { entries = parse(text); })
    .catch(() => { entries = []; })
    .finally(() => { renderChips(); renderStats(); renderHeat(); renderList(); openHash(); });
})();
