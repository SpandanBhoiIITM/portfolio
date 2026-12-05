// NEURAL LAB — real machine learning, running live in the browser. No libraries.
//  1. Neural network playground: an MLP trained with backpropagation + Adam, live decision boundary
//  2. K-Means: k-means++ seeding, Lloyd iterations, Voronoi regions and an elbow curve
//  3. Semantic map: TF-IDF embeddings of Spandan's projects, projected with kernel PCA; live semantic search

const LIME = [198, 255, 77], SIL = [143, 179, 168];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KCOL = ['#C6FF4D', '#8FB3A8', '#E3FFA8', '#D8D2C0', '#7F9A78', '#C9CFC9', '#A6C48A', '#9AA4AE'];
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const gauss = r => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

// shared canvas helper: DPR-aware, resize-observed
function surface(canvas) {
  const ctx = canvas.getContext('2d');
  const s = { ctx, w: 0, h: 0, dpr: 1 };
  const fit = () => { s.dpr = Math.min(devicePixelRatio || 1, 2); s.w = canvas.clientWidth; s.h = canvas.clientHeight; canvas.width = Math.max(1, Math.round(s.w * s.dpr)); canvas.height = Math.max(1, Math.round(s.h * s.dpr)); ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0); };
  new ResizeObserver(fit).observe(canvas); fit();
  return s;
}
const toLocal = (e, el) => { const r = el.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height * 2 - 1)]; };

// ======================================================================
// 1. Neural network (MLP) — forward, backprop, Adam
// ======================================================================
class MLP {
  constructor(sizes, seed = 1) {
    const r = mulberry(seed); this.sizes = sizes; this.W = []; this.b = []; this.m = []; this.v = []; this.t = 0;
    for (let l = 1; l < sizes.length; l++) {
      const n = sizes[l], p = sizes[l - 1], sd = Math.sqrt(2 / (n + p));
      this.W.push(Float64Array.from({ length: n * p }, () => gauss(r) * sd)); this.b.push(new Float64Array(n));
    }
    this.m = [...this.W, ...this.b].map(a => new Float64Array(a.length)); this.v = [...this.W, ...this.b].map(a => new Float64Array(a.length));
  }
  get params() { return this.W.reduce((s, w) => s + w.length, 0) + this.b.reduce((s, b) => s + b.length, 0); }
  forward(x, keep) {
    let a = x; const acts = keep ? [x] : null;
    for (let l = 0; l < this.W.length; l++) {
      const W = this.W[l], b = this.b[l], n = b.length, p = a.length, out = new Float64Array(n), last = l === this.W.length - 1;
      for (let i = 0; i < n; i++) { let z = b[i]; for (let j = 0; j < p; j++) z += W[i * p + j] * a[j]; out[i] = last ? 1 / (1 + Math.exp(-z)) : Math.tanh(z); }
      a = out; if (keep) acts.push(a);
    }
    return keep ? acts : a[0];
  }
  // one full-batch step of binary cross-entropy + Adam; returns loss
  train(X, Y, lr) {
    const L = this.W.length, gW = this.W.map(w => new Float64Array(w.length)), gB = this.b.map(b => new Float64Array(b.length));
    let loss = 0;
    for (let k = 0; k < X.length; k++) {
      const acts = this.forward(X[k], true), yhat = acts[L][0], y = Y[k];
      loss -= y * Math.log(yhat + 1e-9) + (1 - y) * Math.log(1 - yhat + 1e-9);
      let delta = new Float64Array([yhat - y]);
      for (let l = L - 1; l >= 0; l--) {
        const a = acts[l], p = a.length, n = delta.length, W = this.W[l];
        for (let i = 0; i < n; i++) { gB[l][i] += delta[i]; for (let j = 0; j < p; j++) gW[l][i * p + j] += delta[i] * a[j]; }
        if (l > 0) { const nd = new Float64Array(p); for (let j = 0; j < p; j++) { let s = 0; for (let i = 0; i < n; i++) s += W[i * p + j] * delta[i]; nd[j] = s * (1 - a[j] * a[j]); } delta = nd; }
      }
    }
    this.t++; const b1 = 0.9, b2 = 0.999, N = X.length, all = [...this.W, ...this.b], grads = [...gW, ...gB];
    for (let q = 0; q < all.length; q++) {
      const P = all[q], G = grads[q], M = this.m[q], V = this.v[q];
      for (let i = 0; i < P.length; i++) {
        const g = G[i] / N; M[i] = b1 * M[i] + (1 - b1) * g; V[i] = b2 * V[i] + (1 - b2) * g * g;
        P[i] -= lr * (M[i] / (1 - b1 ** this.t)) / (Math.sqrt(V[i] / (1 - b2 ** this.t)) + 1e-8);
      }
    }
    return loss / N;
  }
}

const DATASETS = {
  spiral(n, noise, r) { const pts = []; for (let i = 0; i < n; i++) { const c = i % 2, k = Math.floor(i / 2) / (n / 2), rad = 0.08 + k * 0.82, t = k * 3.2 * Math.PI + c * Math.PI; pts.push([rad * Math.sin(t) + gauss(r) * noise * 0.12, rad * Math.cos(t) + gauss(r) * noise * 0.12, c]); } return pts; },
  circles(n, noise, r) { const pts = []; for (let i = 0; i < n; i++) { const c = i % 2, rad = c ? r() * 0.38 : 0.58 + r() * 0.34, a = r() * Math.PI * 2; pts.push([rad * Math.cos(a) + gauss(r) * noise * 0.1, rad * Math.sin(a) + gauss(r) * noise * 0.1, c]); } return pts; },
  xor(n, noise, r) { const pts = []; for (let i = 0; i < n; i++) { let x = r() * 1.8 - 0.9, y = r() * 1.8 - 0.9; x += x > 0 ? 0.05 : -0.05; y += y > 0 ? 0.05 : -0.05; pts.push([x + gauss(r) * noise * 0.1, y + gauss(r) * noise * 0.1, x * y > 0 ? 1 : 0]); } return pts; },
  moons(n, noise, r) { const pts = []; for (let i = 0; i < n; i++) { const c = i % 2, t = r() * Math.PI; const x = c ? 1 - Math.cos(t) - 0.5 : Math.cos(t) - 0.5, y = c ? 0.5 - Math.sin(t) - 0.25 : Math.sin(t) - 0.25; pts.push([x * 0.6 + gauss(r) * noise * 0.1, y * 0.7 + gauss(r) * noise * 0.1, c]); } return pts; },
  blobs(n, noise, r) { const pts = []; for (let i = 0; i < n; i++) { const c = i % 2; pts.push([(c ? 0.4 : -0.4) + gauss(r) * (0.12 + noise * 0.18), (c ? 0.3 : -0.3) + gauss(r) * (0.12 + noise * 0.18), c]); } return pts; }
};

function neuralDemo(el, { reduced, blip }) {
  el.innerHTML = `
  <div class="nl__stage">
    <canvas class="nl__canvas" id="nnCanvas" aria-label="Decision boundary of the neural network. Click to add a training point."></canvas>
    <div class="nl__hud mono"><span id="nnEpoch">epoch 0</span><span id="nnLoss">loss —</span><span id="nnAcc">acc —</span></div>
    <div class="nl__legend mono"><span><i style="--c:#C6FF4D"></i>class A</span><span><i style="--c:#8FB3A8"></i>class B</span><span>click to add · ring = misclassified</span></div>
  </div>
  <div class="nl__side">
    <div class="nl__group"><span class="nl__label">Dataset</span><div class="chips" id="nnData" role="group" aria-label="Dataset">${Object.keys(DATASETS).map((k, i) => `<button class="chip" type="button" data-v="${k}" aria-pressed="${i === 0}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div></div>
    <div class="nl__group"><span class="nl__label">Architecture</span><canvas class="nl__net" id="nnNet" aria-hidden="true"></canvas>
      <div class="nl__row"><label>Hidden layers <b id="nnLv">2</b></label><input type="range" id="nnLayers" min="1" max="3" value="2"></div>
      <div class="nl__row"><label>Neurons / layer <b id="nnNv">10</b></label><input type="range" id="nnNeurons" min="2" max="16" value="10"></div>
      <label class="check"><input type="checkbox" id="nnPoly"> <span>Polynomial features (x², y², xy)</span></label></div>
    <div class="nl__group"><div class="nl__row"><label>Learning rate <b id="nnLrv">0.03</b></label><input type="range" id="nnLr" min="0" max="4" value="2"></div>
      <div class="nl__row"><label>Noise <b id="nnNoisev">0.3</b></label><input type="range" id="nnNoise" min="0" max="10" value="3"></div>
      <canvas class="nl__spark" id="nnSpark" aria-hidden="true"></canvas></div>
    <div class="nl__btns">
      <button class="btn btn--primary btn--sm" id="nnPlay" type="button">Pause</button>
      <button class="btn btn--ghost btn--sm" id="nnStep" type="button">Step</button>
      <button class="btn btn--ghost btn--sm" id="nnReset" type="button">Reset weights</button>
    </div>
    <div class="nl__paint mono" role="group" aria-label="Class to add when clicking"><span>Paint</span>
      <button class="chip" type="button" data-paint="1" aria-pressed="true">A</button><button class="chip" type="button" data-paint="0" aria-pressed="false">B</button></div>
  </div>`;
  const $ = id => el.querySelector('#' + id);
  const LRS = [0.003, 0.01, 0.03, 0.06, 0.1];
  const st = { data: 'spiral', layers: 2, neurons: 10, lr: 0.03, noise: 0.3, poly: false, playing: !reduced, epoch: 0, loss: NaN, acc: NaN, hist: [], paint: 1, seed: 3 };
  let pts = [], net = null;
  const feat = (x, y) => st.poly ? [x, y, x * x, y * y, x * y] : [x, y];
  const regen = () => { pts = DATASETS[st.data](240, st.noise, mulberry(st.seed++)); };
  const rebuild = () => { net = new MLP([st.poly ? 5 : 2, ...Array(st.layers).fill(st.neurons), 1], st.seed * 7); st.epoch = 0; st.hist = []; st.loss = st.acc = NaN; };
  regen(); rebuild();

  const S = surface($('nnCanvas')), N = surface($('nnNet')), SP = surface($('nnSpark'));
  const G = 72, off = document.createElement('canvas'); off.width = off.height = G; const octx = off.getContext('2d'), img = octx.createImageData(G, G);

  function trainSteps(k) {
    const X = pts.map(p => feat(p[0], p[1])), Y = pts.map(p => p[2]);
    for (let i = 0; i < k; i++) { st.loss = net.train(X, Y, st.lr); st.epoch++; }
    let ok = 0; pts.forEach((p, i) => { if ((net.forward(X[i]) > 0.5 ? 1 : 0) === p[2]) ok++; }); st.acc = ok / pts.length;
    st.hist.push(st.loss); if (st.hist.length > 240) st.hist.shift();
  }
  function drawBoundary() {
    const d = img.data;
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      const x = i / (G - 1) * 2 - 1, y = 1 - j / (G - 1) * 2, p = net.forward(feat(x, y)), k = (j * G + i) * 4;
      const edge = 0, conf = Math.abs(p - 0.5) * 2, c = p > 0.5 ? LIME : SIL, a = 0.06 + conf * 0.3;
      d[k] = edge ? 244 : c[0] * a + 8 * (1 - a); d[k + 1] = edge ? 247 : c[1] * a + 10 * (1 - a); d[k + 2] = edge ? 241 : c[2] * a + 11 * (1 - a); d[k + 3] = 255;
    }
    octx.putImageData(img, 0, 0);
    const { ctx, w, h } = S; ctx.imageSmoothingEnabled = true; ctx.drawImage(off, 0, 0, w, h);
    // grid
    ctx.strokeStyle = 'rgba(244,247,241,.05)'; ctx.lineWidth = 1;
    for (let g = 1; g < 8; g++) { ctx.beginPath(); ctx.moveTo(g * w / 8, 0); ctx.lineTo(g * w / 8, h); ctx.moveTo(0, g * h / 8); ctx.lineTo(w, g * h / 8); ctx.stroke(); }
    pts.forEach(p => {
      const X = (p[0] + 1) / 2 * w, Y = (1 - p[1]) / 2 * h, pred = net.forward(feat(p[0], p[1])) > 0.5 ? 1 : 0;
      ctx.fillStyle = p[2] ? '#C6FF4D' : '#8FB3A8'; ctx.beginPath(); ctx.arc(X, Y, 3.4, 0, 6.29); ctx.fill();
      ctx.strokeStyle = 'rgba(8,10,11,.9)'; ctx.lineWidth = 1; ctx.stroke();
      if (pred !== p[2]) { ctx.strokeStyle = '#F4F7F1'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(X, Y, 6.5, 0, 6.29); ctx.stroke(); }
    });
  }
  let tPulse = 0;
  function drawNet() {
    const { ctx, w, h } = N; ctx.clearRect(0, 0, w, h); tPulse += 0.02;
    const sz = net.sizes, cols = sz.length, pos = sz.map((n, l) => Array.from({ length: n }, (_, i) => [14 + l * (w - 28) / (cols - 1), n === 1 ? h / 2 : 10 + i * (h - 20) / (n - 1)]));
    net.W.forEach((W, l) => { const p = sz[l], n = sz[l + 1];
      for (let i = 0; i < n; i++) for (let j = 0; j < p; j++) { const wv = W[i * p + j], a = Math.min(1, Math.abs(wv) / 2);
        ctx.strokeStyle = wv > 0 ? `rgba(198,255,77,${0.08 + a * 0.6})` : `rgba(143,179,168,${0.08 + a * 0.5})`; ctx.lineWidth = 0.4 + a * 1.8;
        ctx.beginPath(); ctx.moveTo(...pos[l][j]); ctx.lineTo(...pos[l + 1][i]); ctx.stroke();
        if (!reduced && a > 0.55) { const q = (tPulse + (i + j) * 0.13) % 1, A = pos[l][j], B = pos[l + 1][i]; ctx.fillStyle = 'rgba(244,247,241,.8)'; ctx.fillRect(A[0] + (B[0] - A[0]) * q - 1, A[1] + (B[1] - A[1]) * q - 1, 2, 2); } } });
    pos.forEach((col, l) => col.forEach(([x, y]) => { ctx.fillStyle = l === 0 ? '#C9CFC9' : l === cols - 1 ? '#C6FF4D' : '#121617'; ctx.strokeStyle = '#C9CFC9'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 3.6, 0, 6.29); ctx.fill(); ctx.stroke(); }));
  }
  function drawSpark() {
    const { ctx, w, h } = SP; ctx.clearRect(0, 0, w, h); const hs = st.hist; if (hs.length < 2) return;
    const mx = Math.max(...hs, 0.01); ctx.strokeStyle = '#C6FF4D'; ctx.lineWidth = 1.5; ctx.beginPath();
    hs.forEach((v, i) => { const x = i / (hs.length - 1) * w, y = h - 4 - (v / mx) * (h - 10); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
    ctx.fillStyle = '#6E776C'; ctx.font = '10px "JetBrains Mono", monospace'; ctx.fillText('training loss', 2, 10);
  }
  function hud() {
    $('nnEpoch').textContent = `epoch ${st.epoch}`; $('nnLoss').textContent = `loss ${isNaN(st.loss) ? '—' : st.loss.toFixed(3)}`;
    $('nnAcc').textContent = `acc ${isNaN(st.acc) ? '—' : (st.acc * 100).toFixed(1) + '%'}`; $('nnPlay').textContent = st.playing ? 'Pause' : 'Train';
  }
  let frame = 0;
  const api = { active: false, tick() { if (st.playing) trainSteps(4); if (st.playing || frame++ % 20 === 0) { drawBoundary(); hud(); drawSpark(); } drawNet(); } };
  trainSteps(1); drawBoundary(); drawNet(); hud();

  const press = (group, v) => group.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v || b.dataset.paint === v)));
  $('nnData').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; st.data = b.dataset.v; press($('nnData'), st.data); regen(); rebuild(); trainSteps(1); blip('click'); });
  $('nnLayers').addEventListener('input', e => { st.layers = +e.target.value; $('nnLv').textContent = st.layers; rebuild(); trainSteps(1); });
  $('nnNeurons').addEventListener('input', e => { st.neurons = +e.target.value; $('nnNv').textContent = st.neurons; rebuild(); trainSteps(1); });
  $('nnLr').addEventListener('input', e => { st.lr = LRS[+e.target.value]; $('nnLrv').textContent = st.lr; });
  $('nnNoise').addEventListener('input', e => { st.noise = +e.target.value / 10; $('nnNoisev').textContent = st.noise.toFixed(1); st.seed--; regen(); });
  $('nnPoly').addEventListener('change', e => { st.poly = e.target.checked; rebuild(); trainSteps(1); });
  $('nnPlay').addEventListener('click', () => { st.playing = !st.playing; hud(); blip('click'); });
  $('nnStep').addEventListener('click', () => { trainSteps(10); drawBoundary(); hud(); drawSpark(); });
  $('nnReset').addEventListener('click', () => { rebuild(); trainSteps(1); drawBoundary(); hud(); drawSpark(); blip('click'); });
  el.querySelector('.nl__paint').addEventListener('click', e => { const b = e.target.closest('[data-paint]'); if (!b) return; st.paint = +b.dataset.paint; press(el.querySelector('.nl__paint'), b.dataset.paint); });
  $('nnCanvas').addEventListener('click', e => { const [x, y] = toLocal(e, $('nnCanvas')); pts.push([x, y, st.paint]); blip('hover'); drawBoundary(); });
  return api;
}

// ======================================================================
// 2. K-Means — k-means++ seeding, Lloyd's algorithm, elbow method
// ======================================================================
function kmeansDemo(el, { reduced, blip }) {
  el.innerHTML = `
  <div class="nl__stage">
    <canvas class="nl__canvas" id="kmCanvas" aria-label="K-Means clustering. Click to add a point."></canvas>
    <div class="nl__hud mono"><span id="kmIter">iteration 0</span><span id="kmInertia">inertia —</span><span id="kmState">seeded</span></div>
    <div class="nl__legend mono"><span>regions = Voronoi cells of each centroid</span><span>click to add points</span></div>
  </div>
  <div class="nl__side">
    <div class="nl__group"><div class="nl__row"><label>Clusters (k) <b id="kmKv">4</b></label><input type="range" id="kmK" min="2" max="8" value="4"></div></div>
    <div class="nl__group"><span class="nl__label">Elbow method — inertia by k</span><canvas class="nl__elbow" id="kmElbow" aria-hidden="true"></canvas><p class="nl__note" id="kmElbowNote"></p></div>
    <div class="nl__btns">
      <button class="btn btn--primary btn--sm" id="kmRun" type="button">Run</button>
      <button class="btn btn--ghost btn--sm" id="kmStep" type="button">Step</button>
      <button class="btn btn--ghost btn--sm" id="kmSeed" type="button">Re-seed</button>
      <button class="btn btn--ghost btn--sm" id="kmData" type="button">New data</button>
    </div>
    <p class="nl__note">The same algorithm segments customers into Occasional, Regular and High Value in <button class="linkish" type="button" data-project="sellsense">SellSense AI</button>.</p>
  </div>`;
  const $ = id => el.querySelector('#' + id);
  const S = surface($('kmCanvas')), E = surface($('kmElbow'));
  let pts = [], C = [], shown = [], assign = [], iter = 0, inertia = NaN, converged = false, running = false, seed = 11, last = 0, trails = [];
  let k = 4;
  const r = () => rng(); let rng = mulberry(seed);
  function newData() {
    rng = mulberry(seed++); pts = [];
    const centers = 3 + Math.floor(r() * 3);
    for (let c = 0; c < centers; c++) { const cx = r() * 1.3 - 0.65, cy = r() * 1.3 - 0.65, sd = 0.08 + r() * 0.1, n = 50 + Math.floor(r() * 40); for (let i = 0; i < n; i++) pts.push([cx + gauss(r) * sd, cy + gauss(r) * sd]); }
    elbow();
  }
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
  function plusplus(K, rr) {
    const cs = [pts[Math.floor(rr() * pts.length)].slice()];
    while (cs.length < K) {
      const D = pts.map(p => Math.min(...cs.map(c => d2(p, c)))), tot = D.reduce((a, b) => a + b, 0);
      let t = rr() * tot, i = 0; while (t > D[i] && i < D.length - 1) t -= D[i++]; cs.push(pts[i].slice());
    }
    return cs;
  }
  function assignStep(cs) { let wss = 0; const a = pts.map(p => { let bi = 0, bd = Infinity; cs.forEach((c, i) => { const d = d2(p, c); if (d < bd) { bd = d; bi = i; } }); wss += bd; return bi; }); return [a, wss]; }
  function lloyd(cs) { // one iteration: assign, then move centroids to the mean
    const [a] = assignStep(cs); const sum = cs.map(() => [0, 0, 0]);
    pts.forEach((p, i) => { const s = sum[a[i]]; s[0] += p[0]; s[1] += p[1]; s[2]++; });
    return sum.map((s, i) => s[2] ? [s[0] / s[2], s[1] / s[2]] : cs[i].slice());
  }
  function seedCentroids() { C = plusplus(k, mulberry(seed * 13 + k)); shown = C.map(c => c.slice()); trails = C.map(c => [c.slice()]); [assign, inertia] = assignStep(C); iter = 0; converged = false; hud(); }
  function step() {
    if (converged) return;
    const nc = lloyd(C), moved = nc.reduce((m, c, i) => Math.max(m, Math.sqrt(d2(c, C[i]))), 0);
    C = nc; C.forEach((c, i) => trails[i].push(c.slice())); [assign, inertia] = assignStep(C); iter++;
    if (moved < 1e-4) { converged = true; running = false; }
    hud(); blip('hover');
  }
  let elbowVals = [];
  function elbow() {
    elbowVals = [];
    for (let K = 1; K <= 8; K++) { let cs = plusplus(K, mulberry(K * 31)); for (let i = 0; i < 40; i++) cs = lloyd(cs); elbowVals.push(assignStep(cs)[1]); }
    // knee: point with max distance to the line between first and last
    const n = elbowVals.length, x1 = 0, y1 = elbowVals[0], x2 = n - 1, y2 = elbowVals[n - 1]; let best = 1, bd = 0;
    elbowVals.forEach((v, i) => { const d = Math.abs((y2 - y1) * i - (x2 - x1) * v + x2 * y1 - y2 * x1) / Math.hypot(y2 - y1, x2 - x1); if (d > bd) { bd = d; best = i; } });
    $('kmElbowNote').textContent = `The elbow suggests k ≈ ${best + 1} for this data.`;
    elbow.knee = best;
  }
  function drawElbow() {
    const { ctx, w, h } = E; ctx.clearRect(0, 0, w, h); if (!elbowVals.length) return;
    const mx = elbowVals[0], px = i => 10 + i * (w - 20) / 7, py = v => h - 16 - v / mx * (h - 30);
    ctx.strokeStyle = 'rgba(244,247,241,.25)'; ctx.lineWidth = 1.2; ctx.beginPath(); elbowVals.forEach((v, i) => i ? ctx.lineTo(px(i), py(v)) : ctx.moveTo(px(i), py(v))); ctx.stroke();
    elbowVals.forEach((v, i) => { const sel = i === k - 1, knee = i === elbow.knee; ctx.fillStyle = sel ? '#C6FF4D' : knee ? '#F4F7F1' : '#6E776C'; ctx.beginPath(); ctx.arc(px(i), py(v), sel ? 4.5 : 3, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#6E776C'; ctx.font = '10px "JetBrains Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText(i + 1, px(i), h - 3); });
    ctx.textAlign = 'start';
  }
  function draw() {
    const { ctx, w, h } = S, X = x => (x + 1) / 2 * w, Y = y => (1 - y) / 2 * h;
    shown.forEach((s, i) => { s[0] += (C[i][0] - s[0]) * (reduced ? 1 : 0.15); s[1] += (C[i][1] - s[1]) * (reduced ? 1 : 0.15); });
    ctx.fillStyle = '#0A0D0E'; ctx.fillRect(0, 0, w, h);
    // Voronoi regions (coarse grid)
    const g = 14;
    for (let y = 0; y < h; y += g) for (let x = 0; x < w; x += g) {
      const p = [x / w * 2 - 1, 1 - y / h * 2]; let bi = 0, bd = Infinity; shown.forEach((c, i) => { const d = d2(p, c); if (d < bd) { bd = d; bi = i; } });
      ctx.fillStyle = KCOL[bi % 8] + '14'; ctx.fillRect(x, y, g, g);
    }
    pts.forEach((p, i) => { ctx.fillStyle = KCOL[assign[i] % 8]; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(X(p[0]), Y(p[1]), 2.6, 0, 6.29); ctx.fill(); });
    ctx.globalAlpha = 1;
    trails.forEach((t, i) => { if (t.length < 2) return; ctx.strokeStyle = KCOL[i % 8]; ctx.setLineDash([3, 4]); ctx.lineWidth = 1; ctx.beginPath(); t.forEach((c, j) => j ? ctx.lineTo(X(c[0]), Y(c[1])) : ctx.moveTo(X(c[0]), Y(c[1]))); ctx.stroke(); });
    ctx.setLineDash([]);
    shown.forEach((c, i) => { const x = X(c[0]), y = Y(c[1]); ctx.strokeStyle = KCOL[i % 8]; ctx.lineWidth = 2; ctx.fillStyle = '#080A0B';
      ctx.beginPath(); ctx.arc(x, y, 9, 0, 6.29); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - 14, y); ctx.lineTo(x - 5, y); ctx.moveTo(x + 5, y); ctx.lineTo(x + 14, y); ctx.moveTo(x, y - 14); ctx.lineTo(x, y - 5); ctx.moveTo(x, y + 5); ctx.lineTo(x, y + 14); ctx.stroke(); });
  }
  function hud() { $('kmIter').textContent = `iteration ${iter}`; $('kmInertia').textContent = `inertia ${isNaN(inertia) ? '—' : inertia.toFixed(2)}`; $('kmState').textContent = converged ? 'converged ✓' : iter ? 'optimising…' : 'k-means++ seeded'; $('kmRun').textContent = running ? 'Pause' : converged ? 'Converged' : 'Run'; }
  newData(); seedCentroids();
  const api = { active: false, tick(now) { if (running && now - last > (reduced ? 200 : 650)) { last = now; step(); } draw(); drawElbow(); } };
  $('kmK').addEventListener('input', e => { k = +e.target.value; $('kmKv').textContent = k; running = false; seedCentroids(); });
  $('kmRun').addEventListener('click', () => { if (converged) return; running = !running; hud(); blip('click'); });
  $('kmStep').addEventListener('click', () => { running = false; step(); });
  $('kmSeed').addEventListener('click', () => { seed++; running = false; seedCentroids(); blip('click'); });
  $('kmData').addEventListener('click', () => { running = false; newData(); seedCentroids(); blip('click'); });
  $('kmCanvas').addEventListener('click', e => { pts.push(toLocal(e, $('kmCanvas'))); [assign, inertia] = assignStep(C); converged = false; hud(); blip('hover'); });
  if (!reduced) setTimeout(() => { running = true; hud(); }, 600);
  return api;
}

// ======================================================================
// 3. Semantic map — TF-IDF embeddings + kernel PCA + cosine search
// ======================================================================
const STOP = new Set('a an the and or of to in on for with by from is are be as at it its this that into over per each every not no via than then them they their our your his her who what how when where which while into across also more most only any all can'.split(' '));
const tok = s => (s.toLowerCase().match(/[a-z0-9+#]+/g) || []).filter(t => t.length > 1 && !STOP.has(t)).map(t => t.length > 4 && t.endsWith('s') ? t.slice(0, -1) : t);

function semanticDemo(el, P, { reduced, blip, openProject }) {
  const docs = P.projects;
  // --- TF-IDF embedding ---
  const texts = docs.map(p => [p.name, p.name, p.tagline, p.category, p.category, p.problem, p.solution, p.features.join(' '), p.stack.join(' '), p.stack.join(' ')].join(' '));
  const tf = texts.map(t => { const m = new Map(); tok(t).forEach(w => m.set(w, (m.get(w) || 0) + 1)); return m; });
  const df = new Map(); tf.forEach(m => m.forEach((_, w) => df.set(w, (df.get(w) || 0) + 1)));
  const vocab = [...df.keys()], idx = new Map(vocab.map((w, i) => [w, i])), D = vocab.length, n = docs.length;
  const idf = w => Math.log((1 + n) / (1 + (df.get(w) || 0))) + 1;
  const embed = m => { const v = new Float64Array(D); m.forEach((c, w) => { if (idx.has(w)) v[idx.get(w)] = (1 + Math.log(c)) * idf(w); }); const norm = Math.hypot(...v) || 1; return v.map(x => x / norm); };
  const V = tf.map(embed), dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
  // --- kernel PCA on the cosine Gram matrix ---
  const K = V.map(a => V.map(b => dot(a, b)));
  const rowMean = K.map(r => r.reduce((s, x) => s + x, 0) / n), allMean = rowMean.reduce((s, x) => s + x, 0) / n;
  const Kc = K.map((r, i) => r.map((x, j) => x - rowMean[i] - rowMean[j] + allMean));
  const eig = (M, prev) => { let v = Array.from({ length: n }, (_, i) => Math.sin(i * 1.7 + prev.length + 1)); let lam = 0;
    for (let it = 0; it < 300; it++) { let w = M.map(r => r.reduce((s, x, j) => s + x * v[j], 0)); prev.forEach(([pv]) => { const d = w.reduce((s, x, j) => s + x * pv[j], 0); w = w.map((x, j) => x - d * pv[j]); }); lam = Math.hypot(...w); v = w.map(x => x / (lam || 1)); }
    return [v, lam]; };
  const pcs = []; pcs.push(eig(Kc, pcs)); pcs.push(eig(Kc, pcs));
  const trace = Kc.reduce((s, r, i) => s + r[i], 0);
  const coords = docs.map((_, i) => pcs.map(([v, l]) => v[i] * Math.sqrt(l)));
  const span = [0, 1].map(a => { const xs = coords.map(c => c[a]); return [Math.min(...xs), Math.max(...xs)]; });
  const norm2 = c => c.map((x, a) => ((x - span[a][0]) / (span[a][1] - span[a][0] || 1)) * 1.6 - 0.8);
  const P2 = coords.map(norm2);
  const projectQuery = q => { const kq = V.map(v => dot(v, q)), mq = kq.reduce((s, x) => s + x, 0) / n; const kc = kq.map((x, i) => x - mq - rowMean[i] + allMean); return norm2(pcs.map(([v, l]) => kc.reduce((s, x, i) => s + x * v[i], 0) / Math.sqrt(l || 1))); };
  // nearest-neighbour edges
  const edges = []; V.forEach((a, i) => { V.map((b, j) => [j, i === j ? -1 : dot(a, b)]).sort((x, y) => y[1] - x[1]).slice(0, 2).forEach(([j, s]) => { if (!edges.some(e => (e[0] === j && e[1] === i))) edges.push([i, j, s]); }); });

  el.innerHTML = `
  <div class="nl__stage">
    <canvas class="nl__canvas" id="smCanvas" aria-hidden="true"></canvas>
    <div class="nl__hud mono"><span>${D} TF-IDF dims → 2 PCs</span><span>PC1 ${(pcs[0][1] / trace * 100).toFixed(0)}% · PC2 ${(pcs[1][1] / trace * 100).toFixed(0)}% variance</span></div>
    <div class="nl__legend mono"><span><i style="--c:#C6FF4D"></i>featured</span><span><i style="--c:#C9CFC9"></i>archive</span><span>links = nearest neighbours · click a node to open it</span></div>
  </div>
  <div class="nl__side">
    <form class="nl__group" id="smForm"><span class="nl__label">Semantic search over his projects</span>
      <div class="sm__input"><label class="sr-only" for="smQ">Describe a problem or a technology</label><input id="smQ" type="search" placeholder="e.g. privacy-first analytics" autocomplete="off"><button class="iconbtn iconbtn--accent" type="submit" aria-label="Search"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></div>
      <div class="chips" id="smChips">${['multi-agent orchestration', 'forecasting customers', 'privacy UX', 'legal help India', 'speech translation', 'document extraction'].map(q => `<button class="chip" type="button">${q}</button>`).join('')}</div>
    </form>
    <ol class="sm__results" id="smResults" aria-live="polite"><li class="nl__note">Type a query: it's embedded with the same TF-IDF model, ranked by cosine similarity and placed on the map with kernel PCA.</li></ol>
  </div>`;
  const $ = id => el.querySelector('#' + id);
  const S = surface($('smCanvas'));
  let query = null, scores = null, hover = -1, t = 0;
  const show = P2.map(c => [0, 0]);

  function search(q) {
    const m = new Map(); tok(q).forEach(w => m.set(w, (m.get(w) || 0) + 1));
    const known = [...m.keys()].filter(w => idx.has(w));
    if (!known.length) { query = null; scores = null; $('smResults').innerHTML = `<li class="nl__note">None of those words appear in the project corpus (${D} terms). Try a technology or a problem, like “RAG” or “forecasting”.</li>`; return; }
    const qv = embed(m); scores = V.map(v => dot(v, qv)); query = projectQuery(qv).map(v => Math.max(-0.95, Math.min(0.95, v)));
    const ranked = docs.map((p, i) => [p, scores[i], i]).filter(r => r[1] > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const top = ranked[0][1] || 1;
    $('smResults').innerHTML = ranked.map(([p, s, i]) => `<li><button type="button" data-project="${esc(p.id)}" data-i="${i}"><span class="sm__name">${esc(p.name)}</span><span class="sm__bar"><span style="width:${(s / top * 100).toFixed(0)}%"></span></span><span class="mono sm__score">${s.toFixed(3)}</span></button></li>`).join('')
      + `<li class="nl__note">Matched terms: ${known.map(esc).join(', ')}</li>`;
    blip('click');
  }
  $('smForm').addEventListener('submit', e => { e.preventDefault(); search($('smQ').value); });
  $('smChips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; $('smQ').value = b.textContent; search(b.textContent); });
  $('smResults').addEventListener('pointerover', e => { const b = e.target.closest('[data-i]'); hover = b ? +b.dataset.i : -1; });
  const cv = $('smCanvas');
  const pick = e => { const [x, y] = toLocal(e, cv); let bi = -1, bd = 0.012; show.forEach((c, i) => { const d = (c[0] - x) ** 2 + (c[1] - y) ** 2; if (d < bd) { bd = d; bi = i; } }); return bi; };
  cv.addEventListener('pointermove', e => { const i = pick(e); if (i !== hover) { hover = i; if (i >= 0) blip('hover'); } cv.style.cursor = i >= 0 ? 'pointer' : ''; });
  cv.addEventListener('pointerleave', () => { hover = -1; });
  cv.addEventListener('click', e => { const i = pick(e); if (i >= 0) openProject(docs[i].id); });

  function draw() {
    t += 0.01; const { ctx, w, h } = S, X = x => (x + 1) / 2 * w, Y = y => (1 - y) / 2 * h;
    P2.forEach((c, i) => { const f = reduced ? 0 : 0.012; show[i][0] += (c[0] + Math.sin(t + i) * f - show[i][0]) * 0.06; show[i][1] += (c[1] + Math.cos(t * 0.8 + i) * f - show[i][1]) * 0.06; });
    ctx.fillStyle = '#0A0D0E'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(244,247,241,.06)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(w / 2, 10); ctx.lineTo(w / 2, h - 10); ctx.moveTo(10, h / 2); ctx.lineTo(w - 10, h / 2); ctx.stroke();
    ctx.fillStyle = '#6E776C'; ctx.font = '10px "JetBrains Mono", monospace'; ctx.fillText('PC1 →', w - 50, h / 2 - 6); ctx.fillText('PC2 ↑', w / 2 + 6, 18);
    edges.forEach(([i, j, s]) => { const lit = hover === i || hover === j; ctx.strokeStyle = `rgba(244,247,241,${lit ? 0.5 : 0.06 + s * 0.25})`; ctx.lineWidth = lit ? 1.4 : 1; ctx.beginPath(); ctx.moveTo(X(show[i][0]), Y(show[i][1])); ctx.lineTo(X(show[j][0]), Y(show[j][1])); ctx.stroke(); });
    if (query && scores) {
      const qx = X(query[0]), qy = Y(query[1]);
      scores.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0]).slice(0, 3).forEach(([s, i]) => { ctx.strokeStyle = `rgba(198,255,77,${0.25 + s * 0.7})`; ctx.lineWidth = 1 + s * 3; ctx.setLineDash([4, 5]); ctx.lineDashOffset = -t * 30; ctx.beginPath(); ctx.moveTo(qx, qy); ctx.lineTo(X(show[i][0]), Y(show[i][1])); ctx.stroke(); });
      ctx.setLineDash([]);
      const pr = 10 + Math.sin(t * 6) * 3; ctx.strokeStyle = '#C6FF4D'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(qx, qy, pr, 0, 6.29); ctx.stroke();
      ctx.fillStyle = '#C6FF4D'; ctx.beginPath(); ctx.arc(qx, qy, 4, 0, 6.29); ctx.fill(); ctx.font = '600 11px "JetBrains Mono", monospace'; ctx.fillText('QUERY', qx + 14, qy + 4);
    }
    const boxes = [];
    docs.forEach((p, i) => {
      const x = X(show[i][0]), y = Y(show[i][1]), s = scores ? Math.max(0, scores[i]) : 0, hot = hover === i, col = p.featured ? '#C6FF4D' : '#C9CFC9';
      const r = 5 + s * 14 + (hot ? 3 : 0);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3); g.addColorStop(0, col + (hot || s > 0.1 ? '55' : '22')); g.addColorStop(1, col + '00'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3, 0, 6.29); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill();
      ctx.font = `${hot ? 600 : 500} ${w < 520 ? 10.5 : 12}px Inter, system-ui, sans-serif`; ctx.fillStyle = hot || s > 0.1 ? '#F4F7F1' : 'rgba(244,247,241,.62)';
      const tw = ctx.measureText(p.name).width; let lx = Math.max(6, x + r + 7 + tw > w - 6 ? x - r - 7 - tw : x + r + 7), ly = y + 4;
      for (let k = 0; k < 6 && boxes.some(b => lx < b[0] + b[2] && lx + tw > b[0] && Math.abs(ly - b[1]) < 14); k++) ly += 15;
      boxes.push([lx, ly, tw]); ctx.fillText(p.name, lx, ly);
    });
  }
  return { active: false, tick: draw };
}

// ======================================================================
// tabs + render loop (runs only the visible demo while the section is on screen)
// ======================================================================
export function initPlayground(root, P, opts) {
  const tabs = [...root.querySelectorAll('[role=tab]')], panels = [...root.querySelectorAll('[role=tabpanel]')];
  const makers = { nn: el => neuralDemo(el, opts), km: el => kmeansDemo(el, opts), sm: el => semanticDemo(el, P, opts) };
  const demos = {}; let current = 'nn', visible = false, raf = 0;
  function select(id, focus) {
    current = id;
    tabs.forEach(t => { const on = t.dataset.tab === id; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); });
    panels.forEach(p => { p.hidden = p.dataset.panel !== id; });
    if (!demos[id]) demos[id] = makers[id](panels.find(p => p.dataset.panel === id));
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => { select(t.dataset.tab); opts.blip('click'); });
    t.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]; select(n.dataset.tab, true); } });
  });
  select('nn');
  const loop = now => { if (!visible || document.hidden) { raf = 0; return; } demos[current]?.tick(now); raf = requestAnimationFrame(loop); };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) raf = requestAnimationFrame(loop); }).observe(root);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visible && !raf) raf = requestAnimationFrame(loop); });
}
