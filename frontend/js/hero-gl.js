// Hero sculpture — hand-written WebGL (no library).
// A noise-displaced particle sphere wrapped around an inner neural graph,
// with two orbit rings. Reacts to the pointer; pauses when off-screen.

const VERT_POINTS = `
attribute vec3 aPos; attribute float aSeed;
uniform mat4 uMVP; uniform mat3 uRot; uniform float uTime; uniform vec3 uPointer; uniform float uPx; uniform float uEnergy; uniform float uAudio; uniform vec3 uShockDir; uniform float uShockT;
varying float vGlow; varying float vDepth;
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
void main(){
  vec3 n=normalize(aPos);
  float t=uTime*0.22;
  float d=snoise(n*1.45+vec3(t,t*0.6,-t*0.4));
  float d2=snoise(n*3.2-vec3(t*0.7));
  vec3 world=uRot*n;
  float near=pow(max(dot(world,normalize(uPointer)),0.0),6.0)*uEnergy;
  float ang=acos(clamp(dot(world,normalize(uShockDir)),-1.0,1.0));
  float sd=ang-uShockT*2.4;
  float shock=exp(-sd*sd*22.0)*exp(-uShockT*1.3)*step(0.0,uShockT);
  float beat=uAudio*(0.5+0.5*sin(aSeed*30.0+uTime*3.0));
  float r=length(aPos)*(1.0+0.17*d+0.05*d2+0.22*near+0.16*shock+0.09*beat);
  vec3 p=n*r;
  p+=n*0.012*sin(uTime*1.3+aSeed*40.0);
  gl_Position=uMVP*vec4(p,1.0);
  vDepth=clamp((gl_Position.z-2.6)/3.0,0.0,1.0);
  vGlow=smoothstep(0.15,0.75,d)+near*1.4+shock*2.0+beat*0.9;
  gl_PointSize=uPx*(1.1+aSeed*1.5+near*2.5+shock*2.0+uAudio*1.2)*(4.2/gl_Position.w);
}`;

const FRAG_POINTS = `
precision mediump float;
varying float vGlow; varying float vDepth;
void main(){
  vec2 c=gl_PointCoord-0.5; float r=length(c);
  if(r>0.5) discard;
  float a=smoothstep(0.5,0.0,r);
  vec3 silver=vec3(0.80,0.84,0.80); vec3 lime=vec3(0.776,1.0,0.302);
  vec3 col=mix(silver,lime,clamp(vGlow,0.0,1.0));
  float alpha=a*mix(0.95,0.18,vDepth)*(0.55+0.45*clamp(vGlow,0.0,1.0));
  gl_FragColor=vec4(col*alpha,alpha);
}`;

const VERT_LINES = `
attribute vec3 aPos; attribute float aPhase;
uniform mat4 uMVP; uniform float uTime;
varying float vA;
void main(){
  gl_Position=uMVP*vec4(aPos,1.0);
  gl_PointSize=5.0;
  float depth=clamp((gl_Position.z-2.6)/3.0,0.0,1.0);
  vA=(0.25+0.75*pow(0.5+0.5*sin(uTime*1.6+aPhase),3.0))*mix(1.0,0.25,depth);
}`;
const FRAG_LINES = `
precision mediump float; varying float vA; uniform vec3 uColor; uniform float uAlpha;
void main(){ gl_FragColor=vec4(uColor*vA*uAlpha,vA*uAlpha); }`;

// ---------- tiny matrix helpers ----------
const persp = (fov, asp, n, f) => { const t = 1 / Math.tan(fov / 2), nf = 1 / (n - f); return [t / asp,0,0,0, 0,t,0,0, 0,0,(f + n) * nf,-1, 0,0,2 * f * n * nf,0]; };
const mul = (a, b) => { const o = new Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; };
const rotY = a => { const c = Math.cos(a), s = Math.sin(a); return [c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]; };
const rotX = a => { const c = Math.cos(a), s = Math.sin(a); return [1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]; };
const rotZ = a => { const c = Math.cos(a), s = Math.sin(a); return [c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]; };
const trans = (x, y, z) => [1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1];
const mat3of = m => [m[0],m[1],m[2], m[4],m[5],m[6], m[8],m[9],m[10]];

function compile(gl, type, src) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
  return s;
}
function program(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
  return p;
}

// deterministic PRNG so the sculpture is identical on every visit
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export function initHero(canvas, { reduced = false, mobile = false, getLevel = null, shockTarget = null } = {}) {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) return initFallback(canvas, reduced);

  const R = rng(7);
  // ---- particle shell ----
  const N = mobile ? 3800 : 9000;
  const pos = new Float32Array(N * 3), seed = new Float32Array(N);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, rr = Math.sqrt(1 - y * y), th = golden * i;
    const shell = i % 9 === 0 ? 0.82 + R() * 0.1 : 1;
    pos[i * 3] = Math.cos(th) * rr * shell; pos[i * 3 + 1] = y * shell; pos[i * 3 + 2] = Math.sin(th) * rr * shell;
    seed[i] = R();
  }
  // ---- inner neural graph ----
  const M = mobile ? 54 : 90, nodes = [];
  for (let i = 0; i < M; i++) {
    const u = R() * 2 - 1, a = R() * Math.PI * 2, r = 0.25 + Math.cbrt(R()) * 0.42, s = Math.sqrt(1 - u * u);
    nodes.push([Math.cos(a) * s * r, u * r, Math.sin(a) * s * r]);
  }
  const lines = [], phases = [];
  for (let i = 0; i < M; i++) for (let j = i + 1; j < M; j++) {
    const dx = nodes[i][0] - nodes[j][0], dy = nodes[i][1] - nodes[j][1], dz = nodes[i][2] - nodes[j][2];
    if (dx * dx + dy * dy + dz * dz < 0.075) { lines.push(...nodes[i], ...nodes[j]); const ph = R() * 6.28; phases.push(ph, ph + 1.2); }
  }
  // ---- orbit rings ----
  const ring = (r, n) => { const a = []; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; a.push(Math.cos(t) * r, 0, Math.sin(t) * r); } return a; };
  const ringA = ring(1.42, 220), ringPh = new Array(220).fill(0).map((_, i) => i * 0.18);

  let pP, pL;
  try { pP = program(gl, VERT_POINTS, FRAG_POINTS); pL = program(gl, VERT_LINES, FRAG_LINES); }
  catch (e) { return initFallback(canvas, reduced); }

  const buf = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
  const bPos = buf(pos), bSeed = buf(seed);
  const bNodes = buf(new Float32Array(nodes.flat())), bNodeSeed = buf(new Float32Array(M).map(() => 1));
  const bLines = buf(new Float32Array(lines)), bLinePh = buf(new Float32Array(phases));
  const bRing = buf(new Float32Array(ringA)), bRingPh = buf(new Float32Array(ringPh));

  const U = (p, n) => gl.getUniformLocation(p, n);
  const uP = { mvp: U(pP, 'uMVP'), rot: U(pP, 'uRot'), time: U(pP, 'uTime'), ptr: U(pP, 'uPointer'), px: U(pP, 'uPx'), en: U(pP, 'uEnergy'), au: U(pP, 'uAudio'), sdir: U(pP, 'uShockDir'), st: U(pP, 'uShockT') };
  const uL = { mvp: U(pL, 'uMVP'), time: U(pL, 'uTime'), col: U(pL, 'uColor'), a: U(pL, 'uAlpha') };
  const aP = { pos: gl.getAttribLocation(pP, 'aPos'), seed: gl.getAttribLocation(pP, 'aSeed') };
  const aL = { pos: gl.getAttribLocation(pL, 'aPos'), ph: gl.getAttribLocation(pL, 'aPhase') };

  gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let w = 0, h = 0, dpr = 1;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(w * dpr)); canvas.height = Math.max(1, Math.round(h * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();

  // pointer → target rotation + a 3D "attention" direction
  const ptr = { x: 0, y: 0, tx: 0, ty: 0, energy: 0, te: 0 };
  const onMove = e => {
    const r = canvas.getBoundingClientRect();
    ptr.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    ptr.ty = -(((e.clientY - r.top) / r.height) * 2 - 1);
    ptr.te = 1;
  };
  const onLeave = () => { ptr.te = 0; };
  // click / tap anywhere in the hero (outside controls) sends a shockwave across the sculpture
  const shock = { dir: [0, 0, 1], t: -1 };
  const onShock = e => {
    if (e.target.closest && e.target.closest('a,button,input')) return;
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 - 1, y = -(((e.clientY - r.top) / r.height) * 2 - 1);
    shock.dir = [x * 1.4, y * 1.4, 0.8]; shock.t = 0;
    canvas.dispatchEvent(new CustomEvent('shock'));
  };
  if (shockTarget) shockTarget.addEventListener('pointerdown', onShock);
  if (!reduced) { window.addEventListener('pointermove', onMove, { passive: true }); document.addEventListener('pointerleave', onLeave); }

  let visible = true, running = true, raf = 0, last = performance.now(), time = 0, scrollFade = 0;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) loop(); }, { threshold: 0 });
  io.observe(canvas);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = performance.now(); loop(); } });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); running = false; cancelAnimationFrame(raf); });

  const bindAttr = (loc, b, size) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); };

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    time += dt * (reduced ? 0.25 : 1);
    ptr.x += (ptr.tx - ptr.x) * 0.05; ptr.y += (ptr.ty - ptr.y) * 0.05; ptr.energy += (ptr.te - ptr.energy) * 0.04;
    scrollFade = Math.min(1, window.scrollY / (window.innerHeight * 0.9));

    const aspect = w / Math.max(1, h);
    const proj = persp(0.62, aspect, 0.1, 50);
    const scale = aspect < 0.8 ? 0.78 : 1;
    const model = mul(mul(rotX(0.28 - ptr.y * 0.35 + scrollFade * 0.4), rotY(time * 0.11 + ptr.x * 0.6)), [scale,0,0,0, 0,scale,0,0, 0,0,scale,0, 0,0,0,1]);
    const view = trans(0, 0, -4.3 - scrollFade * 0.8);
    const mvp = mul(proj, mul(view, model));

    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);

    // lines + rings
    gl.useProgram(pL);
    gl.uniform1f(uL.time, time);
    gl.uniformMatrix4fv(uL.mvp, false, new Float32Array(mvp));
    gl.uniform3f(uL.col, 0.776, 1.0, 0.302); gl.uniform1f(uL.a, 0.55);
    bindAttr(aL.pos, bLines, 3); bindAttr(aL.ph, bLinePh, 1);
    gl.drawArrays(gl.LINES, 0, lines.length / 3);
    gl.uniform1f(uL.a, 0.9);
    bindAttr(aL.pos, bNodes, 3); bindAttr(aL.ph, bNodeSeed, 1);
    gl.drawArrays(gl.POINTS, 0, M);
    for (let k = 0; k < 2; k++) {
      const rm = mul(mvp, mul(rotZ(k ? -0.5 : 0.35), rotX(k ? 1.2 : 0.18)));
      const spin = mul(rm, rotY(time * (k ? -0.18 : 0.12)));
      gl.uniformMatrix4fv(uL.mvp, false, new Float32Array(spin));
      gl.uniform3f(uL.col, k ? 0.5 : 0.79, k ? 0.6 : 0.81, k ? 0.47 : 0.79); gl.uniform1f(uL.a, k ? 0.22 : 0.3);
      bindAttr(aL.pos, bRing, 3); bindAttr(aL.ph, bRingPh, 1);
      gl.drawArrays(gl.LINE_LOOP, 0, 220);
    }

    // particle shell
    gl.useProgram(pP);
    gl.uniformMatrix4fv(uP.mvp, false, new Float32Array(mvp));
    gl.uniformMatrix3fv(uP.rot, false, new Float32Array(mat3of(model)));
    gl.uniform1f(uP.time, time);
    gl.uniform3f(uP.ptr, ptr.x * 1.2, ptr.y * 1.2, 0.9);
    gl.uniform1f(uP.px, dpr * (mobile ? 1.6 : 1.9));
    gl.uniform1f(uP.en, ptr.energy);
    const lvl = getLevel ? getLevel() : 0;
    gl.uniform1f(uP.au, lvl);
    if (shock.t >= 0) { shock.t += dt; if (shock.t > 3) shock.t = -1; }
    gl.uniform3f(uP.sdir, shock.dir[0], shock.dir[1], shock.dir[2]); gl.uniform1f(uP.st, shock.t);
    bindAttr(aP.pos, bPos, 3); bindAttr(aP.seed, bSeed, 1);
    gl.drawArrays(gl.POINTS, 0, N);
  }
  function loop() {
    cancelAnimationFrame(raf);
    if (!running || !visible || document.hidden) return;
    raf = requestAnimationFrame(t => { frame(t); loop(); });
  }
  last = performance.now(); loop();
  canvas.dataset.renderer = 'webgl';
  return { destroy() { running = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); } };
}

// 2D fallback for devices without WebGL
function initFallback(canvas, reduced) {
  const ctx = canvas.getContext('2d'); if (!ctx) return null;
  canvas.dataset.renderer = 'canvas2d';
  const pts = []; const n = 900, g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) { const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y); pts.push([Math.cos(g * i) * r, y, Math.sin(g * i) * r]); }
  let t = 0, raf = 0;
  const draw = () => {
    const w = canvas.width = canvas.clientWidth, h = canvas.height = canvas.clientHeight;
    ctx.clearRect(0, 0, w, h);
    const R = Math.min(w, h) * 0.32, cx = w * 0.5, cy = h * 0.5, c = Math.cos(t), s = Math.sin(t);
    for (const [x, y, z] of pts) {
      const X = x * c - z * s, Z = x * s + z * c, k = (Z + 2) / 3;
      ctx.fillStyle = `rgba(${Z > 0.4 ? '198,255,77' : '201,207,201'},${0.15 + k * 0.6})`;
      ctx.fillRect(cx + X * R, cy + y * R, 1.6 * k + 0.4, 1.6 * k + 0.4);
    }
    t += reduced ? 0.0008 : 0.003; raf = requestAnimationFrame(draw);
  };
  draw();
  return { destroy() { cancelAnimationFrame(raf); } };
}
