// Skills constellation — a 3D graph projected onto a 2D canvas.
// Hubs = skill groups, stars = skills, faint links = skills used together in a project.

export const GROUP_COLORS = ['#C6FF4D', '#C9CFC9', '#8FB3A8', '#E3FFA8', '#7F9A78', '#D8D2C0', '#A6C48A', '#9AA4AE'];

export function initConstellation(canvas, stage, groups, { onSelect, reduced = false } = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // ---- build graph ----
  const nodes = [], links = [];
  const G = groups.length, golden = Math.PI * (3 - Math.sqrt(5));
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  groups.forEach((g, gi) => {
    const y = 1 - (gi / (G - 1)) * 2, r = Math.sqrt(1 - y * y), th = golden * gi * 1.7;
    const hub = { kind: 'hub', name: g.name, group: gi, x: Math.cos(th) * r, y: y * 0.82, z: Math.sin(th) * r, color: GROUP_COLORS[gi % GROUP_COLORS.length] };
    nodes.push(hub);
    g.items.forEach((it, k) => {
      const a = (k / g.items.length) * Math.PI * 2 + rnd(), b = (rnd() - 0.5) * 1.6, rad = 0.26 + rnd() * 0.12;
      const n = { kind: 'skill', name: it.name, data: it, group: gi, groupName: g.name, color: hub.color,
        x: hub.x + Math.cos(a) * Math.cos(b) * rad, y: hub.y + Math.sin(b) * rad, z: hub.z + Math.sin(a) * Math.cos(b) * rad, ph: rnd() * 6.28 };
      nodes.push(n); links.push({ a: hub, b: n, kind: 'hub', ph: rnd() });
    });
  });
  // co-usage links: skills that share a project
  const byProject = {};
  nodes.filter(n => n.kind === 'skill').forEach(n => (n.data.projects || []).forEach(p => (byProject[p] ||= []).push(n)));
  const seen = new Set();
  Object.values(byProject).forEach(list => {
    for (let i = 0; i < list.length - 1; i++) {
      const a = list[i], b = list[i + 1];
      if (a.group === b.group) continue;
      const key = [a.name, b.name].sort().join('|');
      if (seen.has(key)) continue; seen.add(key);
      links.push({ a, b, kind: 'co', ph: rnd() });
    }
  });

  // ---- view state ----
  let yaw = 0.4, pitch = -0.18, vyaw = reduced ? 0 : 0.0016, vpitch = 0, zoom = 1;
  let w = 0, h = 0, dpr = 1, hover = null, selected = null, dragging = false, moved = 0, lastX = 0, lastY = 0;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = stage.clientWidth; h = stage.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    zoom = Math.min(w, h) * (w < 560 ? 0.38 : 0.44);
  };
  const ro = new ResizeObserver(resize); ro.observe(stage); resize();

  const project = n => {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const x1 = n.x * cy - n.z * sy, z1 = n.x * sy + n.z * cy;
    const y2 = n.y * cp - z1 * sp, z2 = n.y * sp + z1 * cp;
    const persp = 2.6 / (2.6 - z2);
    n.sx = w / 2 + x1 * zoom * persp; n.sy = h / 2 + y2 * zoom * persp; n.sz = z2; n.sp = persp;
  };

  const related = n => {
    if (!n) return null;
    const set = new Set([n]);
    links.forEach(l => { if (l.a === n) set.add(l.b); if (l.b === n) set.add(l.a); });
    return set;
  };

  let t = 0, raf = 0, visible = false;
  function draw() {
    t += 0.016;
    if (!dragging) { yaw += vyaw; pitch += vpitch; vpitch *= 0.92; if (!reduced) vyaw += (0.0016 - vyaw) * 0.02; }
    pitch = Math.max(-1.1, Math.min(1.1, pitch));
    nodes.forEach(project);
    ctx.clearRect(0, 0, w, h);
    const focus = related(hover || selected);

    // links
    links.forEach(l => {
      const lit = focus && focus.has(l.a) && focus.has(l.b);
      const depth = ((l.a.sz + l.b.sz) / 2 + 1.4) / 2.8;
      let alpha = l.kind === 'hub' ? 0.14 + depth * 0.22 : 0.05 + depth * 0.08;
      if (focus) alpha = lit ? 0.8 : alpha * 0.35;
      ctx.strokeStyle = l.kind === 'co' ? `rgba(198,255,77,${alpha})` : `rgba(244,247,241,${alpha})`;
      ctx.lineWidth = lit ? 1.4 : 0.8;
      if (l.kind === 'co') ctx.setLineDash([2, 4]); else ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(l.a.sx, l.a.sy); ctx.lineTo(l.b.sx, l.b.sy); ctx.stroke();
      if (l.kind === 'hub' && !reduced) { // travelling pulse
        const p = (t * 0.35 + l.ph) % 1;
        ctx.fillStyle = `rgba(198,255,77,${(lit ? 0.9 : 0.5) * depth})`;
        ctx.beginPath(); ctx.arc(l.a.sx + (l.b.sx - l.a.sx) * p, l.a.sy + (l.b.sy - l.a.sy) * p, 1.3, 0, 6.29); ctx.fill();
      }
    });
    ctx.setLineDash([]);

    // nodes back-to-front
    const order = nodes.slice().sort((a, b) => a.sz - b.sz);
    ctx.textBaseline = 'middle';
    order.forEach(n => {
      const depth = (n.sz + 1.4) / 2.8;
      const dim = focus && !focus.has(n);
      const isSel = n === selected, isHov = n === hover;
      const base = n.kind === 'hub' ? 5.5 : 2.6 + (reduced ? 0 : Math.sin(t * 2 + n.ph) * 0.4);
      const r = base * n.sp * (isSel || isHov ? 1.6 : 1);
      ctx.globalAlpha = dim ? 0.18 : 0.35 + depth * 0.65;
      if (n.kind === 'hub' || isSel || isHov) {
        const g = ctx.createRadialGradient(n.sx, n.sy, 0, n.sx, n.sy, r * 4);
        g.addColorStop(0, n.color + '66'); g.addColorStop(1, n.color + '00');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(n.sx, n.sy, r * 4, 0, 6.29); ctx.fill();
      }
      ctx.fillStyle = n.color; ctx.beginPath(); ctx.arc(n.sx, n.sy, r, 0, 6.29); ctx.fill();
      if (n.kind === 'hub') { ctx.strokeStyle = n.color; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(n.sx, n.sy, r + 4, 0, 6.29); ctx.stroke(); }

      // labels
      const showLabel = n.kind === 'hub' || isSel || isHov || (focus && focus.has(n)) || (!focus && depth > 0.9 && w > 900);
      if (showLabel) {
        ctx.globalAlpha = dim ? 0.25 : Math.min(1, 0.3 + depth);
        ctx.font = n.kind === 'hub' ? `600 ${w < 560 ? 11 : 12.5}px "JetBrains Mono", monospace` : `500 ${isSel || isHov ? 13 : 11.5}px Inter, system-ui, sans-serif`;
        ctx.fillStyle = n.kind === 'hub' ? n.color : '#F4F7F1';
        const label = n.kind === 'hub' ? n.name.toUpperCase() : n.name;
        const tw = ctx.measureText(label).width;
        let lx = n.sx + r + 8; if (lx + tw > w - 8) lx = n.sx - r - 8 - tw;
        ctx.fillText(label, Math.max(8, lx), n.sy);
      }
    });
    ctx.globalAlpha = 1;
  }
  function loop() { cancelAnimationFrame(raf); if (!visible) return; raf = requestAnimationFrame(() => { draw(); loop(); }); }
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) loop(); });
  io.observe(stage);

  // ---- interaction ----
  const pick = (x, y) => {
    let best = null, bd = 18 * 18;
    nodes.forEach(n => { const dx = n.sx - x, dy = n.sy - y, d = dx * dx + dy * dy; if (d < bd && n.sz > -1.2) { bd = d; best = n; } });
    return best;
  };
  const local = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  stage.addEventListener('pointerdown', e => {
    dragging = true; moved = 0; [lastX, lastY] = [e.clientX, e.clientY];
    stage.classList.add('is-dragging');
    if (e.pointerType === 'mouse') stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    if (dragging && e.pointerType === 'mouse') {
      const dx = e.clientX - lastX, dy = e.clientY - lastY; moved += Math.abs(dx) + Math.abs(dy);
      yaw += dx * 0.006; pitch += dy * 0.004; vyaw = dx * 0.0008; vpitch = dy * 0.0004;
      [lastX, lastY] = [e.clientX, e.clientY];
    }
    const [x, y] = local(e); hover = pick(x, y);
    stage.style.cursor = hover ? 'pointer' : '';
  });
  const end = e => {
    if (!dragging) return; dragging = false; stage.classList.remove('is-dragging');
    if (moved < 6) {
      const [x, y] = local(e); const n = pick(x, y);
      if (n) { selected = n; onSelect && onSelect(n.kind === 'skill' ? n.data : null, n); }
    }
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', () => { dragging = false; stage.classList.remove('is-dragging'); });
  stage.addEventListener('pointerleave', () => { hover = null; });
  // touch: horizontal swipe orbits without blocking vertical page scroll
  let tx = 0;
  stage.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchmove', e => { const x = e.touches[0].clientX; yaw += (x - tx) * 0.008; moved += Math.abs(x - tx); tx = x; }, { passive: true });

  return {
    select(name) {
      const n = nodes.find(n => n.kind === 'skill' && n.name === name);
      if (n) { selected = n; yaw = Math.atan2(n.x, n.z); vyaw = 0; }
    }
  };
}
