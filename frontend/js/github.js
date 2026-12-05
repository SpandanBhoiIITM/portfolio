// Live GitHub explorer — public REST API, cached in the visitor's browser,
// with a dated snapshot fallback. Nothing here is invented: every number comes from GitHub.

const LANG = { Python: '#3572A5', JavaScript: '#f1e05a', TypeScript: '#3178c6', HTML: '#e34c26', Shell: '#89e051', 'Jupyter Notebook': '#DA5B0B', Java: '#b07219', CSS: '#563d7c' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); };
const KEY = 'sb-gh-cache-v1';

function readCache() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
function writeCache(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }

export function initGitHub(cfg) {
  const $ = id => document.getElementById(id);
  const list = $('ghList'), src = $('ghSource'), search = $('ghSearch'), langs = $('ghLangs'), forks = $('ghForks'), retry = $('ghRetry');
  let repos = [], lang = 'All', loaded = false;

  const setSource = (text, live) => { src.textContent = text; src.classList.toggle('is-live', !!live); };

  function render() {
    const q = search.value.trim().toLowerCase();
    const rows = repos.filter(r => (forks.checked || !r.fork) && (lang === 'All' || r.language === lang) && (!q || (r.name + ' ' + (r.description || '')).toLowerCase().includes(q)));
    list.innerHTML = rows.length ? rows.map(r => `
      <li class="gh__item"><a href="${esc(r.html_url)}" target="_blank" rel="noopener noreferrer">
        <span class="gh__name">${esc(r.name)}${r.fork ? ' <span class="mono" style="color:var(--ink3)">fork</span>' : ''}</span>
        <span class="gh__desc ${r.description ? '' : 'is-empty'}">${esc(r.description || 'No description on GitHub')}</span>
        <span class="gh__stats">
          ${r.language ? `<span class="gh__lang" style="--c:${LANG[r.language] || '#8a948a'}">${esc(r.language)}</span>` : ''}
          <span title="Stars">★ ${Number(r.stargazers_count) || 0}</span>
          <span title="Forks">⑂ ${Number(r.forks_count) || 0}</span>
          <span title="Last updated">${esc(fmtDate(r.updated_at))}</span>
        </span></a></li>`).join('') : '<li class="gh__empty">No repositories match.</li>';
  }
  function renderLangs() {
    const counts = {};
    repos.filter(r => forks.checked || !r.fork).forEach(r => { if (r.language) counts[r.language] = (counts[r.language] || 0) + 1; });
    const keys = ['All', ...Object.keys(counts).sort((a, b) => counts[b] - counts[a])];
    if (!keys.includes(lang)) lang = 'All';
    langs.innerHTML = keys.map(k => `<button type="button" class="chip" aria-pressed="${k === lang}" data-lang="${esc(k)}">${esc(k)}${k !== 'All' ? ' · ' + counts[k] : ''}</button>`).join('');
  }
  const use = (data, text, live) => { repos = data; setSource(text, live); renderLangs(); render(); };

  async function loadSnapshot(reason) {
    try {
      const snap = await (await fetch('data/github-snapshot.json')).json();
      use(snap.repos, `${reason} Showing a snapshot captured ${snap.captured}.`, false);
    } catch (e) { setSource('Could not load repositories.', false); list.innerHTML = '<li class="gh__empty">Repositories are unavailable right now — visit GitHub directly.</li>'; }
  }

  async function load(force = false) {
    retry.hidden = true;
    const cache = readCache(), maxAge = (cfg.ghCacheMins || 60) * 60000;
    if (!force && cache && Date.now() - cache.t < maxAge) return use(cache.repos, `Live from GitHub · cached ${fmtDate(cache.t)}`, true);
    if (cfg.liveGithub === false) return loadSnapshot('Live GitHub fetch is disabled in this preview.');
    setSource('Fetching live data from GitHub…', false);
    try {
      const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 8000);
      const r = await fetch(`https://api.github.com/users/${encodeURIComponent(cfg.githubUser)}/repos?per_page=100&sort=updated`, { headers: { Accept: 'application/vnd.github+json' }, signal: ctrl.signal });
      clearTimeout(timer);
      if (r.status === 403 || r.status === 429) {
        const reset = Number(r.headers.get('x-ratelimit-reset')) * 1000;
        const when = reset ? ` Resets at ${new Date(reset).toLocaleTimeString()}.` : '';
        retry.hidden = false;
        if (cache) return use(cache.repos, `GitHub rate limit reached.${when} Showing data cached ${fmtDate(cache.t)}.`, false);
        return loadSnapshot(`GitHub rate limit reached.${when}`);
      }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const data = (await r.json()).map(({ name, description, language, stargazers_count, forks_count, updated_at, homepage, fork, html_url }) => ({ name, description, language, stargazers_count, forks_count, updated_at, homepage, fork, html_url }));
      writeCache({ t: Date.now(), repos: data });
      use(data, `Live from the GitHub API · ${data.length} public repositories`, true);
    } catch (e) {
      retry.hidden = false;
      if (cache) return use(cache.repos, `GitHub unreachable. Showing data cached ${fmtDate(cache.t)}.`, false);
      loadSnapshot('GitHub is unreachable right now.');
    }
  }

  search.addEventListener('input', render);
  forks.addEventListener('change', () => { renderLangs(); render(); });
  langs.addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (!b) return; lang = b.dataset.lang; renderLangs(); render(); });
  retry.addEventListener('click', () => load(true));

  return { load() { if (!loaded) { loaded = true; load(); } } };
}
