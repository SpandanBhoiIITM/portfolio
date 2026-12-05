// SPANDAN / INTELLIGENCE IN MOTION — main controller.
import { initAssistant } from './assistant.js';
import { initGitHub } from './github.js';
import { createAudio } from './audio.js';

const audio = createAudio();

const CFG = window.SPANDAN_CONFIG || {};
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const REDUCED = mqReduced.matches;
const FINE = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const MOBILE = window.matchMedia('(max-width: 760px)').matches;
const root = document.documentElement;
if (!REDUCED) root.classList.add('js-motion');

const ICON = {
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  ext: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>',
  gh: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/></svg>',
  doc: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4M9 13h6M9 17h6"/></svg>',
  mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
  code: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 8l-4 4 4 4M16 8l4 4-4 4"/></svg>',
  hash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9h14M5 15h14M10 4L8 20M16 4l-2 16"/></svg>',
  spark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/></svg>',
  box: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 12h6"/></svg>',
  li: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7"/></svg>'
};

// ======================================================================
// boot
// ======================================================================
let P = null, assistant = null, github = null, smooth = null;

boot();
async function boot() {
  $('#year').textContent = new Date().getFullYear();
  splitText();
  clock();
  try {
    P = await (await fetch('data/portfolio.json')).json();
  } catch (e) {
    $('#projects').innerHTML = '<p class="section__note">Project data could not be loaded. Please refresh, or visit <a href="https://github.com/SpandanBhoiIITM">GitHub</a>.</p>';
    finishIntro(); return;
  }
  renderAbout(); renderProjects(); renderArchive(); renderExperience(); renderSkillIndex(); renderAchievements(); renderLab(); renderContact();
  $('#kbCount').textContent = `${P.projects.length} systems indexed`;

  assistant = initAssistant(P, CFG, { reduced: REDUCED, onMode: (m, model) => { $('#aiMode').textContent = m === 'live' ? `live · ${model || 'LLM'}` : m === 'checking' ? 'connecting…' : 'demo · no LLM'; } });
  github = initGitHub(CFG);
  initPanel(); initPalette(); initExplorer(); initNav(); initReveal(); initCursor(); initMagnetic(); initTilt(); initLab(); initSound();
  smooth = initSmooth();
  initTicker();
  lazy('#heroGL', () => import('./hero-gl.js').then(m => m.initHero($('#heroGL'), { reduced: REDUCED, mobile: MOBILE, getLevel: () => audio.getLevel(), shockTarget: $('.hero') })), '200px');
  lazy('#constStage', () => import('./constellation.js').then(initSkills), '400px');
  lazy('#patentViz', () => patentViz($('#patentViz')), '200px');
  lazy('#neuralLab', () => import('./playground.js').then(m => m.initPlayground($('#neuralLab'), P, { reduced: REDUCED, blip: audio.blip, openProject: id => openProject(id) })), '300px');
  intro();
}

function lazy(sel, fn, margin = '0px') {
  const el = $(sel); if (!el) return;
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); fn(); } }, { rootMargin: margin });
  io.observe(el);
}

// ======================================================================
// intro + text split
// ======================================================================
function intro() {
  const el = $('#intro'), count = $('#introCount'), bar = $('#introBar');
  let seen = false; try { seen = sessionStorage.getItem('sb-intro') === '1'; } catch (e) { /* ignore */ }
  if (REDUCED || seen) { el.remove(); finishIntro(); return; }
  try { sessionStorage.setItem('sb-intro', '1'); } catch (e) { /* ignore */ }
  const start = performance.now(), dur = 1300;
  const step = now => {
    const p = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - p, 3);
    count.textContent = String(Math.round(e * 100)).padStart(3, '0');
    bar.style.width = (e * 100) + '%';
    if (p < 1) requestAnimationFrame(step);
    else { el.classList.add('is-done'); setTimeout(() => el.remove(), 1100); setTimeout(finishIntro, 250); }
  };
  requestAnimationFrame(step);
}
function finishIntro() {
  document.body.classList.remove('is-loading');
  playSplit($$('.hero [data-split]'));
  $$('.hero .reveal-line').forEach((el, i) => setTimeout(() => el.classList.add('in'), 500 + i * 140));
}
function splitText() {
  $$('[data-split]').forEach(el => {
    const words = el.textContent.trim().split(/\s+/);
    el.setAttribute('aria-label', el.textContent.trim());
    el.innerHTML = words.map(w => `<span class="w" aria-hidden="true" style="display:inline-block;white-space:nowrap">${[...w].map(c => `<span class="ch">${esc(c)}</span>`).join('')}</span>`).join(' ');
  });
  const lazySplit = $$('[data-split-scroll]');
  if (lazySplit.length) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); playSplit([e.target]); } }), { threshold: 0.4 });
    lazySplit.forEach(el => io.observe(el));
  }
}
function playSplit(lines) {
  let i = 0;
  lines.forEach((line, li) => $$('.ch', line).forEach(ch => { const d = li * 160 + (i++) * 18; setTimeout(() => ch.classList.add('in'), REDUCED ? 0 : d); }));
}

// ======================================================================
// clock
// ======================================================================
function clock() {
  const el = $('#clock');
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  const tick = () => { el.textContent = fmt.format(new Date()); };
  tick(); setInterval(tick, 1000);
}

// ======================================================================
// renderers
// ======================================================================
function renderAbout() {
  $('#aboutLead').textContent = P.about.lead;
  $('#statement').textContent = '“' + P.meta.statement + '”';
  $('#edu').innerHTML = P.education.map(e => `<li><div><b>${esc(e.degree)}</b><br><span>${esc(e.school)} · ${esc(e.detail)}</span></div><span class="mono">${esc(e.period)}</span></li>`).join('');
  $('#pillars').innerHTML = P.about.pillars.map(p => `<li class="pillar"><span class="pillar__bar"></span><h3>${esc(p.title)}</h3><p>${esc(p.body)}</p></li>`).join('');
}

function renderProjects() {
  const featured = P.projects.filter(p => p.featured);
  $('#projects').innerHTML = featured.map((p, i) => `
    <button class="proj" type="button" data-project="${esc(p.id)}" data-cursor="Open" aria-label="Open case study: ${esc(p.name)}" data-reveal>
      <div class="proj__copy">
        <div class="proj__meta mono"><span>${String(i + 1).padStart(2, '0')}</span><span class="cat">${esc(p.category)}</span><span>${esc(p.year)}</span>${p.links.demo ? '<span>● live</span>' : ''}</div>
        <h3 class="proj__name">${esc(p.name)}</h3>
        <p class="proj__tag">${esc(p.tagline)}</p>
        <ul class="proj__stack">${p.stack.slice(0, 5).map(s => `<li class="tag">${esc(s)}</li>`).join('')}${p.stack.length > 5 ? `<li class="tag">+${p.stack.length - 5}</li>` : ''}</ul>
        <span class="proj__open"><i>${ICON.arrow}</i>Open case study</span>
      </div>
      <div class="proj__viz" aria-hidden="true"><span class="vizlabel mono">${p.diagram === 'tree' ? 'Memory tree' : 'Pipeline'} · live</span>${diagram(p, true)}</div>
    </button>`).join('');
}

function renderArchive() {
  const rest = P.projects.filter(p => !p.featured);
  $('#archive').innerHTML = rest.map(p => `
    <button class="arc" type="button" data-project="${esc(p.id)}" data-cursor="Open">
      <span class="mono">${esc(p.category)} · ${esc(p.year)}</span>
      <h4>${esc(p.name)}</h4><p>${esc(p.tagline)}</p><span class="go">Open case study →</span>
    </button>`).join('');
}

function renderExperience() {
  $('#timeline').insertAdjacentHTML('beforeend', P.experience.map(e => `
    <article class="job">
      <div class="job__top" data-reveal>
        <div><h3 class="job__role">${esc(e.role)}</h3><p class="job__co">${esc(e.company)}</p></div>
        <span class="mono job__when">${esc(e.period)} · ${esc(e.mode)}</span>
      </div>
      <p class="job__product" data-reveal>${esc(e.product)}</p>
      <div class="metrics" data-reveal>${e.metrics.map(m => `
        <div class="metric"><div class="metric__v" data-count="${m.value}" data-dec="${m.decimals}" data-suffix="${esc(m.suffix)}">0${esc(m.suffix)}</div>
        <div class="metric__l">${esc(m.label)}</div><div class="metric__bar"><span style="--w:${m.suffix === '%' ? m.value / 100 : 1}"></span></div></div>`).join('')}
      </div>
      <ul class="job__list" data-reveal>${e.highlights.map(h => `<li>${esc(h)}</li>`).join('')}</ul>
      <ul class="proj__stack" data-reveal>${e.stack.map(s => `<li class="tag">${esc(s)}</li>`).join('')}</ul>
    </article>`).join(''));
}

function renderSkillIndex() {
  const colors = ['#C6FF4D', '#C9CFC9', '#8FB3A8', '#E3FFA8', '#7F9A78', '#D8D2C0', '#A6C48A', '#9AA4AE'];
  $('#skillIndex').innerHTML = P.skills.map((g, i) => `
    <div><h3><i style="--c:${colors[i % colors.length]}"></i>${esc(g.name)}</h3>
    <ul>${g.items.map(s => `<li><button type="button" data-skill="${esc(s.name)}" aria-pressed="false">${esc(s.name)}</button></li>`).join('')}</ul></div>`).join('');
  $('#skillIndex').addEventListener('click', e => {
    const b = e.target.closest('[data-skill]'); if (!b) return;
    const name = b.dataset.skill;
    const g = P.skills.find(g => g.items.some(s => s.name === name));
    showSkill(g.items.find(s => s.name === name), g);
    window.__constellation?.select(name);
  });
}
function showSkill(s, g) {
  const card = $('#skillCard');
  if (!s) return;
  const projects = (s.projects || []).map(id => P.projects.find(p => p.id === id)).filter(Boolean);
  card.innerHTML = `
    <p class="mono eyebrow">${esc(g.name)}</p>
    <h3 class="h3">${esc(s.name)}</h3>
    <dl>
      <div><dt>What it's for</dt><dd>${esc(s.use)}</dd></div>
      <div><dt>How he's applied it</dt><dd>${esc(s.applied)}</dd></div>
      ${projects.length ? `<div><dt>Relevant projects</dt><dd class="links">${projects.map(p => `<button type="button" data-project="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</dd></div>` : ''}
    </dl>`;
  card.classList.remove('flash'); void card.offsetWidth; card.classList.add('flash');
  $$('#skillIndex [data-skill]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.skill === s.name)));
}
function initSkills(mod) {
  window.__constellation = mod.initConstellation($('#constCanvas'), $('#constStage'), P.skills, {
    reduced: REDUCED,
    onSelect: (skill, node) => {
      if (skill) showSkill(skill, P.skills[node.group]);
      else { const g = P.skills[node.group]; showSkill(g.items[0], g); }
    }
  });
}

function renderAchievements() {
  $('#ach').innerHTML = P.achievements.map(a => a.id === 'patent' ? `
    <article class="ach__card patent" data-reveal>
      <svg class="patent__seal" viewBox="0 0 92 92" aria-hidden="true"><defs><path id="sealPath" d="M46 46m-34 0a34 34 0 1 1 68 0a34 34 0 1 1-68 0"/></defs>
        <g class="spin"><text><textPath href="#sealPath">PUBLISHED PATENT · ${esc(a.year)} · ASSISTIVE TECH · </textPath></text></g>
        <circle cx="46" cy="46" r="20" fill="none" stroke="#C6FF4D" stroke-opacity=".5"/><path d="M38 46l6 6 10-12" fill="none" stroke="#C6FF4D" stroke-width="2"/></svg>
      <p class="mono"><b>${esc(a.kind)}</b><span>${esc(a.year)}</span></p>
      <h3>${esc(a.title)}</h3>
      <div class="patent__viz" id="patentViz" role="img" aria-label="Animation: speech waveform converting into hand landmarks and back">
        <canvas></canvas><span class="lbl" style="left:14px">Speech</span><span class="lbl" style="right:14px">Sign</span>
      </div>
      <p>${esc(a.body)}</p>
      <ul class="patent__tags">${a.tags.map(t => `<li class="tag">${esc(t)}</li>`).join('')}</ul>
    </article>` : `
    <article class="ach__card" data-reveal>
      <p class="mono"><b>${esc(a.kind)}</b><span>${esc(a.year)}</span></p>
      <h3>${esc(a.title)}</h3><p>${esc(a.body)}</p>
      ${a.link ? `<a class="more" href="${esc(a.link)}" target="_blank" rel="noopener noreferrer">View ${esc(a.linkLabel || 'link')} ${ICON.ext.replace('<svg', '<svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"')}</a>` : ''}
    </article>`).join('');
}

function renderLab() {
  $('#labTrack').innerHTML = P.lab.map((l, i) => {
    const tag = l.link ? 'a' : 'article';
    const attrs = l.link ? ` href="${esc(l.link)}" target="_blank" rel="noopener noreferrer" data-cursor="View"` : '';
    return `<${tag} class="labcard"${attrs}>
      ${glyph(i)}
      <span class="mono k">${esc(l.kind)}</span>
      <h3>${esc(l.title)}</h3><p>${esc(l.body)}</p>
      <div class="tags">${l.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>
      ${l.link ? '<span class="go">View on GitHub ↗</span>' : ''}
    </${tag}>`;
  }).join('');
}
// small generative motif per lab card (seeded, deterministic)
function glyph(seed) {
  let s = seed * 9301 + 49297; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const pts = Array.from({ length: 7 }, (_, i) => [20 + i * 48 + r() * 18, 20 + r() * 70]);
  const path = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const dots = []; for (let x = 0; x < 18; x++) for (let y = 0; y < 5; y++) dots.push(`<circle cx="${10 + x * 20}" cy="${12 + y * 21}" r=".9"/>`);
  return `<svg viewBox="0 0 360 110" width="100%" height="110" aria-hidden="true" style="border-radius:12px;background:#0A0D0E;border:1px solid var(--line)">
    <g fill="rgba(244,247,241,.18)">${dots.join('')}</g>
    <path d="${path}" fill="none" stroke="#C6FF4D" stroke-width="1.4" stroke-dasharray="4 6" class="pl-flow"/>
    ${pts.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i % 3 ? 2.5 : 4}" fill="${i % 3 ? '#C9CFC9' : '#C6FF4D'}"/>`).join('')}
  </svg>`;
}

function renderContact() {
  const m = P.meta;
  const mail = $('#mailLink'); mail.textContent = m.email; mail.href = 'mailto:' + m.email;
  const links = [
    { label: 'GitHub', sub: '@' + m.githubUser, href: m.github, icon: ICON.gh },
    m.linkedin ? { label: 'LinkedIn', sub: 'Profile', href: m.linkedin, icon: ICON.li } : null,
    { label: 'LeetCode', sub: 'Spandan-Bhoi23', href: m.leetcode, icon: ICON.code },
    { label: 'Resume', sub: 'PDF', href: m.resume, icon: ICON.doc, resume: true }
  ].filter(Boolean);
  $('#contactLinks').innerHTML = links.map(l => `<li><a href="${esc(l.href)}" target="_blank" rel="noopener noreferrer"${l.resume ? ' data-resume' : ''}><span>${esc(l.label)} <span class="mono">${esc(l.sub)}</span></span>${l.icon}</a></li>`).join('');
  $('#copyEmail').addEventListener('click', () => copyEmail());
}
async function copyEmail() {
  const note = $('#copyNote');
  try { await navigator.clipboard.writeText(P.meta.email); note.textContent = 'Copied to clipboard'; }
  catch (e) { note.textContent = 'Copy blocked — select the address above'; }
  setTimeout(() => { note.textContent = ''; }, 2600);
}

// ======================================================================
// architecture diagrams (SVG, animated with CSS)
// ======================================================================
function diagram(p, compact) {
  return p.diagram === 'tree' ? treeSVG(p, compact) : pipelineSVG(p, compact);
}
function nodeSVG(x, y, w, h, label, sub, i, n, cls = '') {
  const fs = Math.min(13, (w - 20) / (label.length * 0.58));
  const ss = Math.min(9.5, (w - 20) / (sub.length * 0.62));
  return `<g class="pl-node ${cls}" style="--d:${(i * 0.45).toFixed(2)}s;--dur:${(n * 0.45 + 0.9).toFixed(2)}s">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10"/>
    <text x="${x + 12}" y="${y + h / 2 - 3}" style="font-size:${fs.toFixed(1)}px">${esc(label)}</text>
    <text class="sub" x="${x + 12}" y="${y + h / 2 + 13}" style="font-size:${ss.toFixed(1)}px">${esc(sub)}</text></g>`;
}
function pipelineSVG(p, compact) {
  const st = p.pipeline, n = st.length;
  const narrow = window.innerWidth < 600;
  const cols = narrow ? 2 : compact ? 3 : Math.min(4, n), W = compact ? 150 : 200, H = compact ? 56 : 62, gx = compact ? 32 : 48, gy = compact ? 50 : 58, pad = compact ? 26 : 28, top = compact ? 52 : 34;
  const rows = Math.ceil(n / cols);
  const VW = pad * 2 + cols * W + (cols - 1) * gx, VH = top + pad + rows * H + (rows - 1) * gy;
  const pos = i => { const row = Math.floor(i / cols), c = i % cols, col = row % 2 ? cols - 1 - c : c; return [pad + col * (W + gx), top + row * (H + gy)]; };
  let edges = '', flows = '';
  const breaks = p.breaks || [];
  for (let i = 0; i < n - 1; i++) {
    if (breaks.includes(i)) continue;
    const [x1, y1] = pos(i), [x2, y2] = pos(i + 1); let d;
    if (y1 === y2) { const dir = x2 > x1; d = `M${dir ? x1 + W : x1} ${y1 + H / 2} L${dir ? x2 : x2 + W} ${y2 + H / 2}`; }
    else d = `M${x1 + W / 2} ${y1 + H} L${x2 + W / 2} ${y2}`;
    edges += `<path class="pl-edge" d="${d}"/>`; flows += `<path class="pl-flow" d="${d}" style="animation-delay:${-i * 0.3}s"/>`;
  }
  // loops (retry) and branches (alternative routes): curved, dashed, labelled
  const curve = ([a, b, label], cls) => {
    const [x1, y1] = pos(a), [x2, y2] = pos(b); let d, lx, ly;
    let anchor = 'start';
    if (x1 === x2) { // same column: bow into the column gap, label sits in the row gap
      const right = x1 + W < VW - pad - 1, sx = right ? x1 + W : x1, bow = right ? 14 : -14, ya = y1 + H / 2, yb = y2 + H / 2;
      d = `M${sx} ${ya} C${sx + bow * 1.6} ${ya} ${sx + bow * 1.6} ${yb} ${sx} ${yb}`; lx = sx + bow * 1.4; ly = (ya + yb) / 2 + 3; anchor = right ? 'start' : 'end';
    } else if (y1 === y2) { // same row: arc above
      const ax = x1 + W / 2, bx = x2 + W / 2, cy = y1 - 26;
      d = `M${ax} ${y1} Q${(ax + bx) / 2} ${cy - 10} ${bx} ${y2}`; lx = (ax + bx) / 2 - 18; ly = cy - 2;
    } else {
      const ax = x1 + W / 2, ay = y1 + H, bx = x2 + W / 2, by = y2;
      d = `M${ax} ${ay} C${ax} ${(ay + by) / 2} ${bx} ${(ay + by) / 2} ${bx} ${by}`; lx = (ax + bx) / 2 + 6; ly = (ay + by) / 2 - 4;
    }
    return `<path class="${cls}" d="${d}"/><text class="pl-looplabel" text-anchor="${anchor}" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}">${cls === 'pl-loop' ? '↺ ' : '↳ '}${esc(label)}</text>`;
  };
  const loops = (p.loops || []).map(l => curve(l, 'pl-loop')).join('') + (p.branches || []).map(l => curve(l, 'pl-loop pl-branch')).join('');
  const nodes = st.map(([l, s], i) => { const [x, y] = pos(i); return nodeSVG(x, y, W, H, l, s, i, n); }).join('');
  return `<svg viewBox="0 0 ${VW} ${VH}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(p.name)} architecture: ${esc(st.map(s => s[0]).join(' → '))}">${edges}${flows}${loops}${nodes}</svg>`;
}
function treeSVG(p, compact) {
  const W = compact ? 130 : 170, H = compact ? 52 : 58, VW = compact ? 560 : 860, VH = compact ? 385 : 330;
  const st = p.pipeline, top = compact ? 60 : 24, gap = compact ? 78 : 64;
  const L = [[VW / 2 - W / 2, top], [VW * 0.27 - W / 2, top + H + gap], [VW * 0.73 - W / 2, top + H + gap], [VW * 0.12 - W / 2 + (compact ? 30 : 0), top + 2 * (H + gap)], [VW * 0.42 - W / 2, top + 2 * (H + gap)], [VW * 0.73 - W / 2, top + 2 * (H + gap)]];
  const E = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5]];
  const c = i => [L[i][0] + W / 2, L[i][1]];
  let edges = '', flows = '';
  E.forEach(([a, b], i) => { const d = `M${c(a)[0]} ${L[a][1] + H} C${c(a)[0]} ${L[a][1] + H + gap / 2} ${c(b)[0]} ${L[b][1] - gap / 2} ${c(b)[0]} ${L[b][1]}`; edges += `<path class="pl-edge" d="${d}"/>`; flows += `<path class="pl-flow" d="${d}" style="animation-delay:${-i * 0.3}s"/>`; });
  const iso = `<path class="pl-loop" d="M${L[1][0] + W + 8} ${L[1][1] + H / 2} L${L[2][0] - 8} ${L[2][1] + H / 2}"/><text class="pl-looplabel" x="${VW / 2 - 24}" y="${L[1][1] + H / 2 - 8}">isolated</text>`;
  const nodes = st.map(([l, s], i) => nodeSVG(L[i][0], L[i][1], W, H, l, s, i, st.length, i === 0 ? 'is-hot' : '')).join('');
  return `<svg viewBox="0 0 ${VW} ${VH}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Memory tree: root, branches inherit context from ancestors, siblings isolated">${edges}${flows}${iso}${nodes}</svg>`;
}

// ======================================================================
// project panel
// ======================================================================
let panelReturn = null, panelId = null;
function initPanel() {
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-project]');
    if (t) { e.preventDefault(); openProject(t.dataset.project, t); }
  });
  const panel = $('#panel');
  panel.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeProject(); const n = e.target.closest('[data-goto]'); if (n) openProject(n.dataset.goto); });
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') closeProject(); trap(e, panel); });
}
function openProject(id, from) {
  const p = P.projects.find(x => x.id === id); if (!p) return;
  const panel = $('#panel'), wasOpen = !panel.hidden;
  if (!wasOpen) panelReturn = from || document.activeElement;
  panelId = id;
  const list = P.projects, idx = list.indexOf(p), prev = list[(idx - 1 + list.length) % list.length], next = list[(idx + 1) % list.length];
  $('#panelBody').innerHTML = `
    <div class="pp">
      <div class="pp__meta mono"><span class="cat">${esc(p.category)}</span><span>${esc(p.year)}</span>${p.links.demo ? '<span>● live demo</span>' : ''}</div>
      <h2 id="panelTitle">${esc(p.name)}</h2>
      <p class="pp__tag">${esc(p.tagline)}</p>
      <div class="pp__links">
        <a class="btn btn--primary btn--sm" href="${esc(p.links.github)}" target="_blank" rel="noopener noreferrer">${ICON.gh}<span>View on GitHub</span></a>
        ${p.links.demo ? `<a class="btn btn--ghost btn--sm" href="${esc(p.links.demo)}" target="_blank" rel="noopener noreferrer"><span>Live demo</span>${ICON.ext}</a>` : ''}
        <button class="btn btn--ghost btn--sm" type="button" id="askAboutProject"><span>Ask Spandan AI about it</span></button>
      </div>
      <figure class="pp__diagram"><span class="mono">${p.diagram === 'tree' ? 'Memory architecture' : 'Architecture & workflow'}</span>${diagram(p, false)}</figure>
      <div class="pp__grid">
        <div class="pp__block"><h3>The problem</h3><p>${esc(p.problem)}</p></div>
        <div class="pp__block"><h3>The solution</h3><p>${esc(p.solution)}</p></div>
        <div class="pp__block"><h3>What it does</h3><ul class="pp__list">${p.features.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>
        <div class="pp__block"><h3>Tech stack</h3><ul class="pp__stack">${p.stack.map(s => `<li class="tag">${esc(s)}</li>`).join('')}</ul>
          ${p.verified && p.verified.length ? `<h3 style="margin-top:36px">Verified in the repository</h3><ul class="pp__list pp__verified">${p.verified.map(v => `<li>${esc(v)}</li>`).join('')}</ul>` : ''}
        </div>
      </div>
      <nav class="pp__next" aria-label="Other projects">
        <button type="button" data-goto="${esc(prev.id)}"><span class="mono">← Previous</span><b>${esc(prev.name)}</b></button>
        <button type="button" data-goto="${esc(next.id)}" style="text-align:right"><span class="mono">Next →</span><b>${esc(next.name)}</b></button>
      </nav>
    </div>`;
  $('#askAboutProject').addEventListener('click', () => { closeProject(); assistant.open('What is ' + p.name + '?'); });
  const sheet = $('#panelSheet');
  sheet.scrollTop = 0;
  if (!wasOpen) {
    panel.hidden = false; lockScroll(true);
    requestAnimationFrame(() => requestAnimationFrame(() => panel.classList.add('is-open')));
  }
  sheet.focus({ preventScroll: true });
}
function closeProject() {
  const panel = $('#panel'); if (panel.hidden) return;
  panel.classList.remove('is-open'); lockScroll(false);
  setTimeout(() => { panel.hidden = true; }, REDUCED ? 0 : 650);
  panelReturn && panelReturn.focus && panelReturn.focus({ preventScroll: true });
}
function lockScroll(on) { document.body.style.overflow = on ? 'hidden' : ''; if (smooth) smooth.paused = on; }
function trap(e, container) {
  if (e.key !== 'Tab') return;
  const f = $$('a[href],button:not([disabled]),input,[tabindex]:not([tabindex="-1"])', container).filter(el => el.offsetParent !== null);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

// ======================================================================
// command palette
// ======================================================================
function initPalette() {
  const pal = $('#palette'), input = $('#paletteInput'), list = $('#paletteList');
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  $$('.kbd-mod').forEach(el => { el.textContent = isMac ? '⌘' : 'Ctrl '; });
  if (!FINE) { $('#openPalette').innerHTML = '<span class="mono">Menu</span>'; $('#openPalette').setAttribute('aria-label', 'Open menu'); $('.footer__k').hidden = true; }
  $$('[data-open-palette] kbd')[0] && ($$('[data-open-palette] kbd')[0].textContent = isMac ? '⌘' : 'Ctrl');
  const go = id => () => scrollToId(id);
  const base = [
    { g: 'Navigate', label: 'Projects', hint: '#work', icon: ICON.hash, run: go('work') },
    { g: 'Navigate', label: 'About', hint: '#about', icon: ICON.hash, run: go('about') },
    { g: 'Navigate', label: 'Experience', hint: '#experience', icon: ICON.hash, run: go('experience') },
    { g: 'Navigate', label: 'Skills', hint: '#skills', icon: ICON.hash, run: go('skills') },
    { g: 'Navigate', label: 'Recognition', hint: '#achievements', icon: ICON.hash, run: go('achievements') },
    { g: 'Navigate', label: 'Neural Lab — live ML demos', hint: '#neural-lab', icon: ICON.hash, run: go('neural-lab') },
    { g: 'Navigate', label: 'Lab', hint: '#lab', icon: ICON.hash, run: go('lab') },
    { g: 'Navigate', label: 'Contact', hint: '#contact', icon: ICON.hash, run: go('contact') },
    { g: 'Actions', label: 'Ask Spandan AI', hint: 'assistant', icon: ICON.spark, run: () => assistant.open() },
    { g: 'Actions', label: 'Toggle generative soundtrack', hint: 'sound', icon: ICON.spark, run: () => toggleSound() },
    { g: 'Actions', label: 'Open GitHub', hint: 'new tab', icon: ICON.gh, run: () => openExternal(P.meta.github) },
    { g: 'Actions', label: 'Open resume', hint: 'PDF', icon: ICON.doc, run: () => openExternal(P.meta.resume) },
    { g: 'Actions', label: 'Copy email address', hint: P.meta.email, icon: ICON.mail, run: () => { scrollToId('contact'); copyEmail(); } },
    ...P.projects.map(p => ({ g: 'Projects', label: p.name, hint: p.category, icon: ICON.box, run: () => openProject(p.id) }))
  ];
  let items = [], sel = 0, ret = null;
  const render = () => {
    const q = input.value.trim().toLowerCase();
    items = base.filter(c => !q || (c.label + ' ' + c.hint + ' ' + c.g).toLowerCase().includes(q));
    if (q) items.unshift({ g: 'Ask', label: `Ask Spandan AI: “${input.value.trim()}”`, hint: 'enter', icon: ICON.spark, run: () => assistant.open(input.value.trim()) });
    sel = Math.min(sel, Math.max(0, items.length - 1));
    let lastG = '';
    list.innerHTML = items.map((c, i) => {
      const head = c.g !== lastG ? `<li class="palette__group" role="presentation">${esc(c.g)}</li>` : ''; lastG = c.g;
      return `${head}<li class="palette__item" role="option" id="pal-${i}" data-i="${i}" aria-selected="${i === sel}"><span class="ic">${c.icon}</span><span class="lbl">${esc(c.label)}</span><span class="hint">${esc(c.hint)}</span></li>`;
    }).join('') || '<li class="palette__group">No commands</li>';
    input.setAttribute('aria-activedescendant', items.length ? 'pal-' + sel : '');
    $('#pal-' + sel)?.scrollIntoView({ block: 'nearest' });
  };
  const open = () => { if (!pal.hidden) return; ret = document.activeElement; pal.hidden = false; input.value = ''; sel = 0; render(); input.focus(); lockScroll(true); };
  const close = () => { if (pal.hidden) return; pal.hidden = true; lockScroll(false); ret && ret.focus && ret.focus({ preventScroll: true }); };
  const run = i => { const c = items[i]; if (!c) return; close(); setTimeout(c.run, 30); };
  window.__palette = { open, close };
  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); pal.hidden ? open() : close(); }
  });
  $('#openPalette').addEventListener('click', open);
  $$('[data-open-palette]').forEach(b => b.addEventListener('click', open));
  input.addEventListener('input', () => { sel = 0; render(); });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % Math.max(1, items.length); render(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + items.length) % Math.max(1, items.length); render(); }
    else if (e.key === 'Enter') { e.preventDefault(); run(sel); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'Tab') e.preventDefault();
  });
  list.addEventListener('click', e => { const li = e.target.closest('[data-i]'); if (li) run(+li.dataset.i); });
  list.addEventListener('mousemove', e => { const li = e.target.closest('[data-i]'); if (li && +li.dataset.i !== sel) { sel = +li.dataset.i; $$('.palette__item', list).forEach(el => el.setAttribute('aria-selected', String(+el.dataset.i === sel))); } });
  pal.addEventListener('click', e => { if (e.target.closest('[data-close]')) close(); });
}
function openExternal(url) {
  const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
  document.body.appendChild(a); a.click(); a.remove();
}

// ======================================================================
// explorer
// ======================================================================
function initExplorer() {
  const btn = $('#explorerToggle'), body = $('#explorerBody');
  btn.addEventListener('click', () => {
    const open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open)); body.hidden = !open;
    body.classList.toggle('is-open', open);
    if (open) github.load();
  });
}

// ======================================================================
// navigation: anchors, active section, scrolled state
// ======================================================================
function scrollToId(id) {
  const el = document.getElementById(id); if (!el) return;
  const y = id === 'top' ? 0 : el.getBoundingClientRect().top + window.scrollY - 72;
  if (smooth && smooth.enabled) smooth.to(y); else window.scrollTo({ top: y, behavior: REDUCED ? 'auto' : 'smooth' });
  el.setAttribute('tabindex', '-1'); setTimeout(() => el.focus({ preventScroll: true }), REDUCED ? 0 : 700);
}
function initNav() {
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const id = a.getAttribute('href').slice(1); if (!id || !document.getElementById(id)) return;
    e.preventDefault(); scrollToId(id);
  });
  const links = $$('.nav__links a'), ind = $('#navInd');
  const ids = links.map(a => a.getAttribute('href').slice(1));
  const move = a => {
    if (!a) { ind.style.opacity = 0; links.forEach(l => l.classList.remove('is-active')); return; }
    links.forEach(l => l.classList.toggle('is-active', l === a));
    ind.style.opacity = 1; ind.style.width = a.offsetWidth + 'px'; ind.style.transform = `translateX(${a.offsetLeft}px)`;
  };
  const vis = new Map();
  const io = new IntersectionObserver(es => {
    es.forEach(e => vis.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0));
    let best = null, br = 0; ids.forEach(id => { const r = vis.get(id) || 0; if (r > br) { br = r; best = id; } });
    move(best ? links[ids.indexOf(best)] : null);
  }, { threshold: [0, 0.15, 0.3, 0.5], rootMargin: '-30% 0px -40% 0px' });
  ids.forEach(id => { const el = document.getElementById(id); el && io.observe(el); });
  window.addEventListener('resize', () => move($('.nav__links a.is-active')));
}

// ======================================================================
// reveals + counters
// ======================================================================
function initReveal() {
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    const el = e.target;
    const delay = REDUCED ? 0 : (+el.dataset.delay || 0);
    setTimeout(() => { el.classList.add('in'); if (el.classList.contains('eyebrow')) scramble(el); }, delay);
    if (el.classList.contains('metrics')) $$('.metric', el).forEach((m, i) => setTimeout(() => countUp(m), i * 180));
  }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  // stagger siblings
  $$('[data-reveal]').forEach(el => {
    const sibs = $$(':scope > [data-reveal]', el.parentElement); const i = sibs.indexOf(el);
    if (i > 0 && !el.classList.contains('proj')) el.dataset.delay = Math.min(i, 5) * 90;
    io.observe(el);
  });
  $$('.pillar, .venn').forEach(el => io.observe(el));
}
function countUp(m) {
  const v = $('.metric__v', m), to = +v.dataset.count, dec = +v.dataset.dec, suf = v.dataset.suffix, bar = $('.metric__bar span', m);
  bar.style.transform = `scaleX(${bar.style.getPropertyValue('--w') || 1})`;
  if (REDUCED) { v.textContent = to.toFixed(dec) + suf; return; }
  const start = performance.now(), dur = 1800;
  const step = now => { const p = Math.min(1, (now - start) / dur), e = 1 - Math.pow(2, -10 * p); v.textContent = (to * (p === 1 ? 1 : e)).toFixed(dec) + suf; if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

// ======================================================================
// smooth scrolling (Lenis-style inertial wheel, desktop only)
// ======================================================================
function initSmooth() {
  const S = { enabled: FINE && !REDUCED, paused: false, target: window.scrollY, cur: window.scrollY, running: false, to(y) { this.target = clamp(y); this.cur = window.scrollY; run(); } };
  if (!S.enabled) return S;
  root.classList.add('has-smooth');
  const max = () => document.documentElement.scrollHeight - window.innerHeight;
  const clamp = y => Math.max(0, Math.min(max(), y));
  let raf = 0;
  function run() {
    if (S.running) return; S.running = true;
    const step = () => {
      S.cur += (S.target - S.cur) * 0.1;
      if (Math.abs(S.target - S.cur) < 0.5) { S.cur = S.target; window.scrollTo(0, S.cur); S.running = false; return; }
      window.scrollTo(0, S.cur); raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  window.addEventListener('wheel', e => {
    if (S.paused || e.ctrlKey || e.defaultPrevented) return;
    if (e.target.closest && e.target.closest('.panel, .palette, .assistant, .lab__track, .gh__list, .constellation__stage')) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (!S.running) S.target = S.cur = window.scrollY;
    S.target = clamp(S.target + e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? window.innerHeight : 1));
    run();
  }, { passive: false });
  window.addEventListener('scroll', () => { if (!S.running) S.target = S.cur = window.scrollY; }, { passive: true });
  ['keydown', 'pointerdown'].forEach(ev => window.addEventListener(ev, () => { if (S.running) { cancelAnimationFrame(raf); S.running = false; } }, { passive: true }));
  return S;
}

// ======================================================================
// scroll-linked ticker: progress, nav state, marquee, timeline, parallax
// ======================================================================
function initTicker() {
  const prog = $('#progress'), nav = $('#nav'), marquee = $('#marquee'), fill = $('#timelineFill'), tl = $('#timeline'), glow = $('.contact__glow'), venn = $('.venn svg');
  let lastY = window.scrollY, x = 0, vel = 0;
  const loop = () => {
    const y = window.scrollY, max = document.documentElement.scrollHeight - window.innerHeight;
    prog.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    nav.classList.toggle('is-scrolled', y > 40);
    if (!REDUCED) {
      vel += ((y - lastY) - vel) * 0.1;
      x -= 0.5 + Math.abs(vel) * 0.35;
      const w = marquee.scrollWidth / 2; if (-x > w) x += w;
      marquee.style.transform = `translate3d(${x}px,0,0)`;
      if (glow) { const r = glow.parentElement.getBoundingClientRect(); glow.style.transform = `translate(-50%, ${Math.max(-120, r.top * 0.15)}px)`; }
      if (venn) { const r = venn.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) venn.style.transform = `rotate(${(r.top - innerHeight / 2) * 0.02}deg)`; }
    }
    if (tl && fill) { const r = tl.getBoundingClientRect(); const p = Math.max(0, Math.min(1, (innerHeight * 0.7 - r.top) / r.height)); fill.style.transform = `scaleY(${REDUCED ? 1 : p})`; }
    lastY = y;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// ======================================================================
// cursor, magnetic buttons, card tilt
// ======================================================================
function initCursor() {
  if (!FINE || REDUCED) return;
  root.classList.add('has-cursor');
  const dot = $('#cursorDot'), ring = $('#cursorRing'), text = $('#cursorText');
  let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, shown = false;
  window.addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; if (!shown) { shown = true; rx = mx; ry = my; } }, { passive: true });
  document.addEventListener('pointerover', e => {
    const view = e.target.closest('[data-cursor]'), hov = e.target.closest('a,button,input,[role=option]');
    ring.classList.toggle('is-view', !!view); text.textContent = view ? view.dataset.cursor : '';
    ring.classList.toggle('is-hover', !view && !!hov);
  });
  document.addEventListener('pointerleave', () => { dot.style.opacity = ring.style.opacity = 0; });
  document.addEventListener('pointerenter', () => { dot.style.opacity = ring.style.opacity = 1; });
  const loop = () => {
    rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18;
    dot.style.transform = `translate3d(${mx}px,${my}px,0)`; ring.style.transform = `translate3d(${rx}px,${ry}px,0)`;
    requestAnimationFrame(loop);
  };
  loop();
}
function initMagnetic() {
  if (!FINE || REDUCED) return;
  $$('[data-magnetic]').forEach(el => {
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
      el.style.transform = `translate(${x * 0.22}px, ${y * 0.3}px)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transition = 'transform .6s cubic-bezier(.2,.7,.1,1)'; el.style.transform = ''; setTimeout(() => { el.style.transition = ''; }, 600); });
  });
}
function initTilt() {
  if (!FINE || REDUCED) return;
  $$('.proj').forEach(card => {
    const viz = $('.proj__viz', card);
    card.addEventListener('pointermove', e => {
      const r = card.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      card.style.setProperty('--mx', px * 100 + '%'); card.style.setProperty('--my', py * 100 + '%');
      const vr = viz.getBoundingClientRect(), vx = (e.clientX - vr.left) / vr.width - 0.5, vy = (e.clientY - vr.top) / vr.height - 0.5;
      viz.style.transform = `rotateY(${vx * 10}deg) rotateX(${-vy * 8}deg) translateZ(0)`;
    });
    card.addEventListener('pointerleave', () => { viz.style.transform = ''; });
  });
}
function initLab() {
  const track = $('#labTrack');
  const by = dir => { const card = $('.labcard', track); const w = card ? card.getBoundingClientRect().width + 20 : 300; track.scrollBy({ left: dir * w, behavior: REDUCED ? 'auto' : 'smooth' }); };
  $('#labPrev').addEventListener('click', () => by(-1));
  $('#labNext').addEventListener('click', () => by(1));
  track.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); by(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); by(-1); } });
}

// ======================================================================
// patent visual: speech waveform ⇄ hand landmarks
// ======================================================================
function patentViz(box) {
  if (!box) return;
  const c = $('canvas', box), ctx = c.getContext('2d'); if (!ctx) return;
  // abstract 21-point hand landmark layout (original drawing, wrist at bottom)
  const H = [[0, 1], [-.35, .78], [-.55, .52], [-.68, .3], [-.78, .1], [-.2, .4], [-.25, .1], [-.28, -.12], [-.3, -.32], [0, .36], [0, .04], [0, -.2], [0, -.42], [.2, .4], [.24, .12], [.27, -.1], [.29, -.28], [.38, .48], [.48, .3], [.55, .14], [.6, 0]];
  const B = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20]];
  let w = 0, h = 0, t = 0, raf = 0, on = false;
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2); w = box.clientWidth; h = box.clientHeight; c.width = w * d; c.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
  new ResizeObserver(size).observe(box); size();
  const draw = () => {
    t += REDUCED ? 0 : 0.016;
    ctx.clearRect(0, 0, w, h);
    const mid = h / 2, left = w * 0.08, waveW = w * 0.36;
    // waveform
    const bars = Math.floor(waveW / 6);
    for (let i = 0; i < bars; i++) {
      const x = left + i * 6, env = Math.sin(i / bars * Math.PI);
      const a = (Math.sin(i * 0.5 + t * 4) * 0.5 + Math.sin(i * 0.23 - t * 2.3) * 0.5) * env;
      const bh = 4 + Math.abs(a) * h * 0.32;
      ctx.fillStyle = `rgba(201,207,201,${0.35 + env * 0.5})`;
      ctx.fillRect(x, mid - bh / 2, 2, bh);
    }
    // bidirectional channel
    const x1 = left + waveW + 14, x2 = w * 0.62;
    ctx.strokeStyle = 'rgba(244,247,241,.18)'; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.moveTo(x1, mid - 8); ctx.lineTo(x2, mid - 8); ctx.moveTo(x1, mid + 8); ctx.lineTo(x2, mid + 8); ctx.stroke(); ctx.setLineDash([]);
    const p1 = (t * 0.45) % 1, p2 = (t * 0.45 + 0.5) % 1;
    ctx.fillStyle = '#C6FF4D'; ctx.beginPath(); ctx.arc(x1 + (x2 - x1) * p1, mid - 8, 3, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#C9CFC9'; ctx.beginPath(); ctx.arc(x2 - (x2 - x1) * p2, mid + 8, 3, 0, 6.29); ctx.fill();
    // hand landmarks
    const hx = w * 0.8, hy = mid + 4, s = Math.min(h * 0.38, w * 0.14), wob = REDUCED ? 0 : Math.sin(t * 1.4) * 0.05;
    const P2 = H.map(([x, y], i) => [hx + (x + (i > 4 ? wob * (1 - y) : 0)) * s, hy + (y - 0.3) * s]);
    ctx.strokeStyle = 'rgba(198,255,77,.55)'; ctx.lineWidth = 1.2;
    B.forEach(([a, b]) => { ctx.beginPath(); ctx.moveTo(...P2[a]); ctx.lineTo(...P2[b]); ctx.stroke(); });
    P2.forEach(([x, y], i) => { ctx.fillStyle = i % 4 === 0 ? '#C6FF4D' : '#F4F7F1'; ctx.beginPath(); ctx.arc(x, y, i % 4 === 0 ? 2.8 : 2, 0, 6.29); ctx.fill(); });
  };
  const loop = () => { cancelAnimationFrame(raf); if (!on) return; raf = requestAnimationFrame(() => { draw(); loop(); }); };
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) loop(); }).observe(box);
  draw();
}

// ======================================================================
// sound: generative soundtrack toggle, nav visualizer, UI cues, first-visit toast
// ======================================================================
function toggleSound() {
  const on = audio.toggle(), btn = $('#soundBtn');
  btn.setAttribute('aria-pressed', String(on));
  btn.setAttribute('aria-label', on ? 'Mute generative soundtrack' : 'Play generative soundtrack');
  $('#soundLabel').textContent = on ? 'Sound on' : 'Sound';
  $('#soundToast').hidden = true;
  try { localStorage.setItem('sb-sound', on ? '1' : '0'); } catch (e) { /* ignore */ }
}
function initSound() {
  const btn = $('#soundBtn'), cv = $('#soundViz'), ctx = cv.getContext('2d');
  btn.addEventListener('click', toggleSound);
  $('#toastPlay').addEventListener('click', toggleSound);
  $('#toastClose').addEventListener('click', () => { $('#soundToast').hidden = true; });
  let asked = false; try { asked = localStorage.getItem('sb-sound') !== null; } catch (e) { /* ignore */ }
  if (!asked) setTimeout(() => { if (!audio.on) { $('#soundToast').hidden = false; setTimeout(() => { $('#soundToast').hidden = true; }, 9000); } }, 3200);
  // UI cues (only audible while the soundtrack plays)
  let lastBlip = 0;
  document.addEventListener('pointerover', e => { const t = e.target.closest('a,button,[role=tab],.proj'); if (!t || !audio.on) return; const now = performance.now(); if (now - lastBlip > 90) { lastBlip = now; audio.blip('hover'); } });
  document.addEventListener('click', e => { if (e.target.closest('a,button') && !e.target.closest('#soundBtn,#toastPlay')) audio.blip('click'); });
  // 7-bar spectrum in the nav button
  const draw = () => {
    ctx.clearRect(0, 0, 44, 20);
    const f = audio.on ? audio.getSpectrum() : null, t = performance.now() / 1000;
    for (let i = 0; i < 7; i++) {
      const v = f ? f[2 + i * 4] / 255 : 0.08 + (REDUCED ? 0 : Math.sin(t * 2 + i) * 0.03);
      const h = Math.max(2, v * 18);
      ctx.fillStyle = audio.on ? '#C6FF4D' : '#6E776C';
      ctx.fillRect(2 + i * 6, 10 - h / 2, 3, h);
    }
    requestAnimationFrame(draw);
  };
  draw();
}

// ======================================================================
// decode effect for section labels
// ======================================================================
function scramble(el) {
  if (REDUCED || el.dataset.scrambled) return;
  el.dataset.scrambled = '1';
  const text = el.textContent, glyphs = '01<>/_#░▒▚▞*+=';
  el.setAttribute('aria-label', text); el.classList.add('scramble');
  let f = 0; const total = 26;
  const step = () => {
    const done = Math.floor((f / total) * text.length);
    el.textContent = text.split('').map((c, i) => i < done || c === ' ' ? c : glyphs[(i * 7 + f * 3) % glyphs.length]).join('');
    if (f++ < total) requestAnimationFrame(step); else { el.textContent = text; el.removeAttribute('aria-label'); }
  };
  step();
}
