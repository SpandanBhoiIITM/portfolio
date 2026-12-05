// Spandan AI — grounded assistant.
// Live mode: POST {apiBase}/api/chat (FastAPI backend, LLM key kept server-side).
// Demo mode: answers are retrieved from the portfolio knowledge base in the browser.
// The UI always says which mode produced an answer.

const STOP = new Set('a an the is are was were be been of to in on for and or with what whom how why when where which does do did can could his he him her she it its this that these those me you your tell explain give show list any some much many has have had i my please'.split(' '));
const tokens = s => (s.toLowerCase().normalize('NFKD').match(/[a-z0-9+#.]+/g) || [])
  .map(t => t.replace(/[.]+$/, '')).filter(t => t && !STOP.has(t)).map(t => (t.length > 4 && t.endsWith('s') ? t.slice(0, -1) : t));

// ---------- knowledge base ----------
export function buildKB(P) {
  const docs = [];
  const add = (id, title, text, answer) => docs.push({ id, title, text, answer, toks: tokens(title + ' ' + text) });
  P.projects.forEach(p => add('project:' + p.id, p.name,
    [p.tagline, p.category, p.problem, p.solution, p.features.join('. '), p.stack.join(' '), (p.verified || []).join('. ')].join(' '), projectAnswer(p)));
  P.skills.forEach(g => g.items.forEach(s => add('skill:' + s.name, s.name, `${g.name} ${s.use} ${s.applied}`, skillAnswer(s, g, P))));
  P.achievements.forEach(a => add('achievement:' + a.id, a.title, `${a.kind} ${a.body}`, `**${a.title}** (${a.kind}, ${a.year})\n\n${a.body}`));
  P.experience.forEach(e => add('experience', e.company, `${e.role} ${e.product} ${e.highlights.join(' ')} metrics F1 latency`,
    `**${e.role} — ${e.company}** (${e.period}, ${e.mode})\n\n${e.summary}\n\n${e.highlights.map(h => '- ' + h).join('\n')}`));
  P.education.forEach(e => add('education:' + e.school, e.school, `${e.degree} ${e.detail} ${e.period}`, `**${e.degree}** — ${e.school} (${e.period}). ${e.detail}.`));
  return docs;
}

function projectAnswer(p) {
  const links = [`[GitHub](${p.links.github})`]; if (p.links.demo) links.push(`[Live demo](${p.links.demo})`);
  return `**${p.name}** — ${p.tagline}\n\n**Problem:** ${p.problem}\n\n**Solution:** ${p.solution}\n\n${p.features.slice(0, 4).map(f => '- ' + f).join('\n')}\n\n**Stack:** ${p.stack.join(', ')}\n\n${links.join(' · ')}`;
}
function skillAnswer(s, g, P) {
  const names = (s.projects || []).map(id => P.projects.find(p => p.id === id)?.name).filter(Boolean);
  return `**${s.name}** (${g.name}) — ${s.use}\n\n**How Spandan has used it:** ${s.applied}` + (names.length ? `\n\n**Projects:** ${names.join(', ')}` : '');
}

const ALIASES = { 'research-agent': ['research agent', 'design research', 'synthesis agent', 'persona'], 'hierarchical-ai': ['hierarchical', 'memory tree'], 'tds-virtual-ta': ['virtual ta', 'teaching assistant', 'tds'], 'edu-counsel': ['edu counsel', 'educounsel', 'edu-counsel', 'stream recommendation'], 'pharmacy': ['pharmacy', 'inventory'], 'docusense': ['docusense', 'docu sense'], 'sellsense': ['sellsense', 'sell sense'], 'frameflow': ['frameflow', 'frame flow', 'subtitle'], 'nyayamate': ['nyayamate', 'nyaya', 'legal'], 'uxlens': ['uxlens', 'ux lens'], 'linguabridge': ['linguabridge', 'lingua'] };

export function demoAnswer(q, P, docs) {
  const ql = ' ' + q.toLowerCase().replace(/[^a-z0-9+#. -]/g, ' ') + ' ';
  const qt = tokens(q);
  // 1) curated FAQ (strong intent)
  let best = null, bs = 0;
  P.assistant.faqs.forEach(f => {
    let sc = 0;
    f.keys.forEach(k => { const kn = tokens(k)[0] || k; if (qt.some(t => t === kn || (kn.length > 3 && t.length > 3 && (t.startsWith(kn) || kn.startsWith(t))))) sc += 1; });
    if (sc > bs) { bs = sc; best = f; }
  });
  // 2) a specific project named
  const proj = P.projects.find(p => ql.includes(' ' + p.name.toLowerCase() + ' ') || ql.includes(p.id) || (ALIASES[p.id] || []).some(a => ql.includes(a)));
  // 3) a specific skill named
  let skill = null;
  for (const g of P.skills) for (const sk of g.items) {
    const n = sk.name.toLowerCase();
    if (!skill && n.length > 2 && new RegExp('(^|[^a-z])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z]|$)').test(ql)) skill = [sk, g];
  }
  if (proj && !(best && best.id === 'triagent' && proj.id === 'triagent') && !(best && bs >= 2 && best.id === 'strongest'))
    return { answer: projectAnswer(proj), sources: [proj.name] };
  if (best && bs >= 2) return { answer: best.answer, sources: ['Curated answer'] };
  if (skill) return { answer: skillAnswer(skill[0], skill[1], P), sources: [skill[0].name] };
  if (best) return { answer: best.answer, sources: ['Curated answer'] };
  // 4) BM25 over the knowledge base
  const hits = bm25(qt, docs).slice(0, 3);
  if (hits.length && hits[0].score > 1.2) {
    const d = hits[0].doc;
    return { answer: d.answer || `Here's what the portfolio says about **${d.title}**:\n\n${d.text.slice(0, 420)}…`, sources: hits.map(h => h.doc.title) };
  }
  return { answer: "I couldn't find that in Spandan's portfolio, and in demo mode I only answer from it. Try asking about his projects, skills, experience, patent or how to contact him.", sources: [] };
}

export function retrieve(q, docs, k = 6) {
  // documents whose title is named in the question come first, then BM25 ranking
  const ql = q.toLowerCase().replace(/[^a-z0-9+#. -]/g, ' ');
  const named = docs.filter(d => d.id.startsWith('project:') && (ql.includes(d.title.toLowerCase()) || ql.includes(d.title.toLowerCase().split(' ')[0])));
  const ranked = bm25(tokens(q), docs).map(h => h.doc).filter(d => !named.includes(d));
  return [...named, ...ranked].slice(0, k);
}

function bm25(qt, docs, k1 = 1.4, b = 0.75) {
  if (!qt.length) return [];
  const N = docs.length, avg = docs.reduce((s, d) => s + d.toks.length, 0) / N;
  const df = {}; qt.forEach(t => { df[t] = docs.filter(d => d.toks.includes(t)).length; });
  return docs.map(doc => {
    let score = 0;
    qt.forEach(t => {
      const tf = doc.toks.filter(x => x === t).length; if (!tf) return;
      const idf = Math.log(1 + (N - df[t] + 0.5) / (df[t] + 0.5));
      score += idf * (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * doc.toks.length / avg));
    });
    return { doc, score };
  }).filter(h => h.score > 0).sort((a, b) => b.score - a.score);
}

// ---------- safe markdown ----------
const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function inline(s) {
  return esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
}
export function md(src) {
  const out = []; let list = null;
  const close = () => { if (list) { out.push(`</${list}>`); list = null; } };
  src.split('\n').forEach(line => {
    const ul = line.match(/^\s*[-*]\s+(.*)/), ol = line.match(/^\s*\d+[.)]\s+(.*)/);
    if (ul || ol) { const kind = ul ? 'ul' : 'ol'; if (list !== kind) { close(); out.push(`<${kind}>`); list = kind; } out.push(`<li>${inline((ul || ol)[1])}</li>`); }
    else if (!line.trim()) close();
    else { close(); out.push(`<p>${inline(line)}</p>`); }
  });
  close(); return out.join('');
}

// ---------- UI ----------
export function initAssistant(P, cfg, { reduced = false, onMode } = {}) {
  const $ = id => document.getElementById(id);
  const orb = $('orb'), panel = $('assistant'), log = $('assistantLog'), form = $('assistantForm'), input = $('assistantInput'), chips = $('assistantChips'), modeEl = $('assistantMode');
  const docs = buildKB(P);
  // "same-origin" = the API is served by this site (Netlify Function); "" = offline demo mode
  const api = (cfg.apiBase === 'same-origin' ? location.origin : (cfg.apiBase || '')).replace(/\/$/, '');
  let mode = api ? 'checking' : 'offline', model = '', busy = false;
  let history = [];
  try { history = JSON.parse(sessionStorage.getItem('sb-chat') || '[]'); } catch (e) { history = []; }

  const setMode = (m, info = '') => {
    mode = m; model = info;
    const txt = m === 'live' ? `Live · ${info || 'LLM'} · grounded in portfolio` : m === 'demo' ? 'Demo mode · backend has no LLM key · curated answers' : m === 'offline' ? 'Demo mode · no LLM connected · curated answers' : 'Connecting…';
    modeEl.innerHTML = `<i></i>${esc(txt)}`;
    modeEl.className = 'mono assistant__mode ' + (m === 'live' ? 'is-live' : 'is-demo');
    onMode && onMode(m, info);
  };
  setMode(mode);
  if (api) {
    fetch(api + '/api/health').then(r => r.ok ? r.json() : Promise.reject(r.status))
      .then(j => setMode(j.mode === 'live' ? 'live' : 'demo', j.model || ''))
      .catch(() => setMode('offline'));
  }

  const save = () => { try { sessionStorage.setItem('sb-chat', JSON.stringify(history.slice(-30))); } catch (e) { /* storage unavailable */ } };
  const scroll = () => { log.scrollTop = log.scrollHeight; };
  const bubble = (role, html) => { const d = document.createElement('div'); d.className = 'msg msg--' + role; d.innerHTML = html; log.appendChild(d); scroll(); return d; };
  const srcLine = (m, sources) => {
    const label = m === 'live' ? `LLM · ${model || 'live'}` : 'Demo · retrieved from portfolio';
    return `<span class="msg__src">${esc(label)}${sources && sources.length ? ' · ' + esc(sources.slice(0, 3).join(', ')) : ''}</span>`;
  };

  function renderHistory() {
    log.innerHTML = '';
    if (!history.length) bubble('ai', md("Hi — I'm Spandan's portfolio assistant. Ask me about his projects, skills, experience, patent or how to reach him."));
    history.forEach(m => bubble(m.role === 'user' ? 'user' : 'ai', m.role === 'user' ? esc(m.content) : md(m.content) + srcLine(m.mode, m.sources)));
  }
  chips.innerHTML = P.assistant.suggestions.map(s => `<button type="button">${esc(s)}</button>`).join('');
  chips.addEventListener('click', e => { const b = e.target.closest('button'); if (b) ask(b.textContent); });

  async function typeOut(el, text, m, sources) {
    if (reduced) { el.innerHTML = md(text) + srcLine(m, sources); return; }
    const words = text.split(/(\s+)/), dur = Math.min(1400, 250 + words.length * 10), t0 = performance.now();
    await new Promise(res => {
      const step = now => {
        const i = Math.ceil(words.length * Math.min(1, (now - t0) / dur));
        el.innerHTML = md(words.slice(0, i).join('')); scroll();
        if (i < words.length) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
    el.innerHTML = md(text) + srcLine(m, sources); scroll();
  }

  async function ask(q) {
    q = (q || '').trim(); if (!q || busy) return;
    busy = true; input.value = '';
    history.push({ role: 'user', content: q }); bubble('user', esc(q));
    const el = bubble('ai', '<span class="typing" aria-label="Thinking"><span></span><span></span><span></span></span>');
    let res = null, used = mode;
    if (api && mode !== 'offline') {
      try {
        const r = await fetch(api + '/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: q, history: history.slice(-8, -1).map(({ role, content }) => ({ role, content })) }) });
        if (r.status === 429) throw new Error('rate');
        if (!r.ok) throw new Error('http ' + r.status);
        const j = await r.json(); res = { answer: j.answer, sources: j.notice ? ['LLM unavailable — fallback', ...(j.sources || [])] : (j.sources || []) }; used = j.mode === 'live' ? 'live' : 'demo';
        if (j.model) model = j.model;
      } catch (e) {
        res = null; used = 'offline';
        if (e.message === 'rate') res = { answer: "You're asking faster than the assistant's rate limit allows. Give it a few seconds and try again.", sources: [] };
      }
    }
    if (!res) { await new Promise(r => setTimeout(r, reduced ? 0 : 450)); res = demoAnswer(q, P, docs); used = used === 'live' ? 'live' : 'demo'; }
    await typeOut(el, res.answer, used, res.sources);
    history.push({ role: 'assistant', content: res.answer, mode: used, sources: res.sources }); save();
    busy = false;
  }

  form.addEventListener('submit', e => { e.preventDefault(); ask(input.value); });
  $('assistantClear').addEventListener('click', () => { history = []; save(); renderHistory(); input.focus(); });

  const open = (q) => {
    if (panel.hidden) { panel.hidden = false; orb.setAttribute('aria-expanded', 'true'); renderHistory(); }
    input.focus();
    if (q) ask(q);
  };
  const close = () => { panel.hidden = true; orb.setAttribute('aria-expanded', 'false'); orb.focus(); };
  orb.addEventListener('click', () => (panel.hidden ? open() : close()));
  $('assistantClose').addEventListener('click', close);
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });

  return { open, close, ask, docs };
}
