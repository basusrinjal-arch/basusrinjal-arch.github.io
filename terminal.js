/* Finterm in 3D, one screen before the projects. One dot for every NSE stock in Finterm's own nightly file (read live from Finterm, data/terminal.json if that fails).
   Four steps, one button each: 0 every stock, 1 stacked by the day's move, 2 what the screener keeps, 3 the same dots as the profit and loss of one NIFTY call option.
   Nothing is downloaded until the section is close. Plain WebGL, no library. Without WebGL (or on Data Saver) a still picture stands in and the steps still work. */
(() => {
  const box = document.getElementById("terminal"); if (!box) return;
  const $ = s => box.querySelector(s), all = s => [...box.querySelectorAll(s)], APP = "https://basusrinjal-arch.github.io/finterm-india/";
  const cv = $("canvas"), ring = $(".book-ring"), card = $(".book-loan"), tagBox = $(".book-tags"), pickBtn = $("#term-pick"), stopBtn = $("#term-stop"), open = $("#term-open");
  const steps = all(".loan-step"), stepBtns = all("[data-step]"), LINKS = [["", "Open Finterm"], ["#heatmap", "Open the heatmap"], ["#screener", "Open the screener"], ["#options", "Open the options tool"]];
  const calmQ = matchMedia("(prefers-reduced-motion: reduce)"), conn = navigator.connection, lowData = !!(conn && (conn.saveData || /2g/.test(conn.effectiveType || "")));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = x => x * x * (3 - 2 * x), nf = (v, d = 0) => v.toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const MAXPE = 15, MINYIELD = 2;   /* the example search: the same two boxes as Finterm's screener */

  let step = 0, begun = false, touched = false, dirty = true, gl = null;
  const goTo = k => { step = k; dirty = true; if (chosen >= 0) show(-1); steps.forEach((s, i) => s.classList.toggle("on", i === k)); stepBtns.forEach((b, i) => b.setAttribute("aria-pressed", String(i === k))); open.href = APP + LINKS[k][0]; open.textContent = LINKS[k][1]; };
  stepBtns.forEach((b, i) => b.addEventListener("click", () => { touched = true; goTo(i); }));
  box.addEventListener("pointerdown", () => { touched = true; });
  const still = () => box.classList.add("still");

  let n = 0, D = null, O = null, pos = null, buf = [], own = null, dots = null, line = null, tags = [], raf = 0, aim = 0, trip = 1;
  let W = 0, H = 0, dpr = 1, cap = 2, T = 0, intro = 0, spin = 0, sway = 0, drag = 0, tilt = 0, held = null, turning = true, seen = false, slow = 0, last = 0, chosen = -1, hover = -1, V = null;

  /* ---- the option, with the same formula and interest rate (the RBI repo rate) Finterm uses ---- */
  const cdf = x => { const s = x < 0 ? -1 : 1; x = Math.abs(x) / Math.SQRT2; const t = 1 / (1 + .3275911 * x); return .5 * (1 + s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x))); };
  const call = (S, K, t, r, v) => { if (t <= 0) return Math.max(S - K, 0); const q = v * Math.sqrt(t), d = (Math.log(S / K) + (r + v * v / 2) * t) / q; return S * cdf(d) - K * Math.exp(-r * t) * cdf(d - q); };
  const option = f => {
    const x = f.NIFTY, day = Date.parse(f.date), left = e => Math.round((Date.parse(e) - day) / 864e5), e = Object.keys(x.expiries).sort((a, b) => Math.abs(left(a) - 28) - Math.abs(left(b) - 28))[0];
    const row = x.expiries[e].filter(k => k[1] > 0).sort((a, b) => Math.abs(a[0] - x.spot) - Math.abs(b[0] - x.spot))[0], days = left(e), r = RATE; let lo = .01, hi = 1.5;
    for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; call(x.spot, row[0], days / 365, r, m) > row[1] ? hi = m : lo = m; }
    return { k: row[0], prem: row[1], lot: x.lot, spot: x.spot, e, days, r, v: (lo + hi) / 2, risk: row[1] * x.lot };
  };
  const RATE = .06, COLS = 53, SPAN = .06;
  const result = (S, d) => O.lot * (call(S, O.k, d / 365, O.r, O.v) - O.prem);
  const cell = i => { const rowN = Math.floor(n / COLS), c = i % COLS, r = Math.floor(i / COLS); return r >= rowN ? null : { S: O.spot * (1 - SPAN + 2 * SPAN * c / (COLS - 1)), d: O.days * (1 - r / (rowN - 1)), c, r, rowN }; };

  /* ---- where every dot stands in each step: x, y, z, size (0 = hidden), tone. Tone 0 grey, 1 green, 2 red, 3 amber, plus how bright (0 to .99) ---- */
  const FLOOR = [-2.9, -2.45, -1.9, -1.35], GRID = [0, .5, .55, .8];
  const arrange = () => {
    const rnd = (() => { let s = 11; return () => (s = s * 16807 % 2147483647) / 2147483647; })(), P = [0, 1, 2, 3].map(() => new Float32Array(n * 5)), put = (a, i, x, y, z, s, t) => P[a].set([x, y, z, s, t], i * 5);
    own = new Float32Array(n); for (let i = 0; i < n; i++) own[i] = rnd();
    const top = Math.max(...D.map(s => s.value)), tone = s => s.p > 0 ? 1 : s.p < 0 ? 2 : 0, bright = s => .42 + .55 * Math.min(1, Math.abs(s.p) / 4), size = s => clamp(.17 * Math.cbrt(s.value / top), .026, .17);
    [...D.keys()].sort((a, b) => own[a] - own[b]).forEach((i, k) => { const y = 1 - 2 * (k + .5) / n, r = Math.sqrt(1 - y * y), a = k * Math.PI * (3 - Math.sqrt(5)), R = 2.65; put(0, i, R * r * Math.cos(a), R * y, R * r * Math.sin(a), size(D[i]), tone(D[i]) + bright(D[i])); });
    /* half a percent to a column, and everything past 7% in the last one */
    const cols = {}; D.forEach((s, i) => { const c = s.p === 0 ? 0 : Math.sign(s.p) * Math.min(15, 1 + Math.floor(Math.abs(s.p) / .5)); (cols[c] = cols[c] || []).push(i); });
    Object.entries(cols).forEach(([c, list]) => list.sort((a, b) => D[b].value - D[a].value).forEach((i, k) => { const l = Math.floor(k / 12), q = k % 12; put(1, i, c * .285 + (q % 2 - .5) * .115, FLOOR[1] + .07 + l * .155, (Math.floor(q / 2) - 2.5) * .125, .046, tone(D[i]) + (k < 1 ? .95 : .62)); }));
    D.peak = Math.max(...Object.values(cols).map(l => Math.ceil(l.length / 12))) * .155;
    D.forEach((s, i) => {
      s.kept = s.pe > 0 && s.pe < MAXPE && s.yield >= MINYIELD; const x = s.pe > 0 ? clamp(Math.log(s.pe / 4) / Math.log(150 / 4), 0, 1) * 6.4 - 3.9 + (s.pe < 4 || s.pe > 150 ? rnd() * .5 : 0) : 3.1 + rnd() * 1, z = s.yield ? 1.5 - Math.min(1, s.yield / 8) * 4.1 - rnd() * .1 : 1.6 + rnd() * 1.1;
      put(2, i, x, s.kept ? FLOOR[2] + 1.7 + .9 * s.range : FLOOR[2] + .06, z, s.kept ? .062 + .06 * Math.cbrt(s.value / top) : .030, s.kept ? 3.97 : tone(s) + .34);
    });
    const best = result(O.spot * (1 + SPAN), 0); O.unit = 3.5 / best;
    for (let i = 0; i < n; i++) { const c = cell(i); if (!c) { put(3, i, 0, FLOOR[3], 0, 0, 0); continue; } const v = result(c.S, c.d); put(3, i, (c.c / (COLS - 1) - .5) * 6.8, FLOOR[3] + v * O.unit, (c.r / (c.rowN - 1) - .5) * 4.6, .040, (v >= 0 ? 1 : 2) + .45 + .5 * Math.min(1, Math.abs(v) / (v >= 0 ? best * .6 : O.risk))); }
    return P;
  };

  const TURN = `uniform vec4 cam,view; uniform float px,mid; vec4 place(vec3 p,out float d){p.y-=mid; vec3 q=vec3(p.x*cam.x+p.z*cam.y,p.y,-p.x*cam.y+p.z*cam.x); float y=q.y*cam.z-q.z*cam.w,z=q.y*cam.w+q.z*cam.z; d=view.x-z; return vec4(view.y*q.x/d+view.z,px*y/d+view.w,0.,1.);}`;
  const VS = `precision highp float; attribute vec4 a,b; attribute float ta,tb,own; uniform float k,seg,intro,dpr; varying vec4 col; ${TURN}
vec3 hue(float t){float h=floor(t+.001); vec3 c=h<.5?vec3(.45,.58,.72):h<1.5?vec3(.14,.88,.55):h<2.5?vec3(1.,.27,.27):vec3(1.,.66,.20); return c*fract(t+.001);}
void main(){ float m=clamp(k*1.55-own*.55,0.,1.),e=m*m*(3.-2.*m),an=own*40.; vec3 p=mix(a.xyz,b.xyz,e)+sin(3.14159*m)*.5*vec3(cos(an),.7*sin(an*1.7),sin(an));
  float size=mix(a.w,b.w,e),on=mix(step(.001,a.w),step(.001,b.w),e),drop=clamp(intro*1.9-own*.9,0.,1.); drop=1.-pow(1.-drop,3.); p*=mix(2.6,1.,drop); on*=drop;
  float d; gl_Position=place(p,d); if(d<.3||on<.01)gl_Position=vec4(3.,3.,0.,1.); float s=size*px*dpr/d; gl_PointSize=clamp(s*2.5,2.,150.);
  float far=mix(1.,seg<.5?mix(.26,.55,e):.55,smoothstep(view.x-2.5,view.x+3.,d)); col=vec4(mix(hue(ta),hue(tb),e),on*far*clamp(s,.45,1.)); }`;
  const FS = `precision mediump float; varying vec4 col; void main(){float d=length(gl_PointCoord-.5)*2.; if(d>1.)discard; float c=smoothstep(.62,.40,d),g=1.-d; gl_FragColor=vec4(col.rgb*(c+g*g*.35)*col.a,1.);}`;
  const LV = `precision highp float; attribute vec2 p; uniform float y; varying float f; ${TURN} void main(){float d; gl_Position=place(vec3(p.x,y,p.y),d); f=1.-smoothstep(view.x-1.,view.x+5.5,d)*.75;}`, LF = `precision mediump float; varying float f; uniform float on; void main(){gl_FragColor=vec4(vec3(.15,.27,.38)*f*on,1.);}`;
  const make = (v, f, at) => {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) || "shader"); return o; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("link");
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const x = gl.getActiveUniform(p, i).name; u[x] = gl.getUniformLocation(p, x); } return { p, u, a: Object.fromEntries(at.map(x => [x, gl.getAttribLocation(p, x)])) };
  };
  const setup = () => {
    dots = make(VS, FS, ["a", "b", "ta", "tb", "own"]); line = make(LV, LF, ["p"]); const mk = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; };
    buf = pos.map(mk); buf.own = mk(own); const g = []; for (let i = 0; i <= 12; i++) { const t = i / 12 - .5; g.push(-4.2, t * 5.6, 4.2, t * 5.6); } for (let i = 0; i <= 18; i++) { const t = (i / 18 - .5) * 8.4; g.push(t, -2.8, t, 2.8); } buf.grid = mk(new Float32Array(g)); buf.gridN = g.length / 2;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(.027, .067, .106, 1);
  };

  const size = () => { W = cv.clientWidth; H = cv.clientHeight; dpr = Math.min(devicePixelRatio || 1, cap, W < 700 ? 1.75 : 2); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); gl.viewport(0, 0, cv.width, cv.height); dirty = true; };
  /* camera for each step: tilt, turn, the height it looks at, and the width and height to fit */
  const CAM = [[.22, 0, 0, 6.3, 6.1], [.20, .30, -.3, 9.6, 5.6], [.46, .42, -.7, 9.6, 5.6], [.40, -.50, -.25, 10, 6.6]];
  const look = () => {
    const i = Math.min(2, Math.floor(T)), f = T - i, m = smooth(f), c = CAM[i].map((v, j) => v + (CAM[i + 1][j] - v) * m), wide = W / H, side = wide > 1.05, F = 2.75, w1 = smooth(clamp(T, 0, 1));
    const dist = Math.max(9, c[3] * F / (2 * wide * (side ? .50 : .92)) + (side ? 0 : 1), c[4] * F / (2 * (side ? .86 : .385))), yaw = spin * (1 - w1) + sway * w1 + c[1] + drag, pitch = clamp(c[0] + tilt, .02, 1.3);
    return { i, f, m, cy: Math.cos(yaw), sy: Math.sin(yaw), cp: Math.cos(pitch), sp: Math.sin(pitch), dist, px: F, fx: F / wide, ox: side ? .48 : 0, oy: side ? .02 : .47, side, mid: c[2] };
  };
  const project = (x, y, z) => { y -= V.mid; const qx = x * V.cy + z * V.sy, qz = -x * V.sy + z * V.cy, yy = y * V.cp - qz * V.sp, d = V.dist - (y * V.sp + qz * V.cp); return [(V.fx * qx / d + V.ox + 1) / 2 * W, (1 - V.px * yy / d - V.oy) / 2 * H, d]; };
  const here = i => { const A = pos[V.i], B = pos[V.i + 1], o = i * 5, m = clamp(V.f * 1.55 - own[i] * .55, 0, 1), e = smooth(m), h = Math.sin(Math.PI * m) * .5, a = own[i] * 40; if ((e < .5 ? A : B)[o + 3] === 0) return null; return project(A[o] + (B[o] - A[o]) * e + h * Math.cos(a), A[o + 1] + (B[o + 1] - A[o + 1]) * e + h * .7 * Math.sin(a * 1.7), A[o + 2] + (B[o + 2] - A[o + 2]) * e + h * Math.sin(a)); };
  const nearest = (x, y, reach) => { let best = -1, bd = 1e9; if (!V) return best; for (let i = 0; i < n; i++) { const p = here(i); if (!p) continue; const q = (p[0] - x) ** 2 + (p[1] - y) ** 2, d = q + (p[2] - V.dist) * 22; if (q < reach * reach && d < bd) { bd = d; best = i; } } return best; };

  const makeTags = () => {
    tagBox.textContent = ""; tags = []; const add = (at, x, y, z, a, b, g, ax = 0) => { const el = document.createElement("div"); el.className = "tag t" + g; el.innerHTML = `<b>${a}</b><span>${b}</span>`; tagBox.appendChild(el); tags.push({ at, x, y, z, el, ax }); };
    const up = D.filter(s => s.p > 0).length, down = D.filter(s => s.p < 0).length, kept = D.filter(s => s.kept).length;
    add(1, -2.2, FLOOR[1] + D.peak * .80, 0, nf(down), "fell", 2, -1); add(1, 1.7, FLOOR[1] + D.peak * .62, 0, nf(up), "rose", 1);
    add(2, -2.6, FLOOR[2] + 3.5, -.4, nf(kept), "stocks kept", 3); add(2, 1.2, FLOOR[2] - .45, 2.8, nf(n - kept), "left out", 0);
    const be = O.k + O.prem; add(3, 3.4, FLOOR[3] + result(O.spot * (1 + SPAN), 0) * O.unit, 2.3, "₹" + nf(result(O.spot * (1 + SPAN), 0)), `profit at ${nf(O.spot * (1 + SPAN))}`, 1, -1); add(3, -3.4, FLOOR[3] + .35, 2.3, "₹" + nf(O.risk), "the most it can lose", 2);
    O.be = be;
  };
  const drawTags = () => tags.forEach(t => { const o = clamp(1 - Math.abs(T - t.at) * 5, 0, 1); t.el.style.opacity = o; if (!o) return; const p = project(t.x, t.y, t.z), w = t.el.offsetWidth, h = t.el.offsetHeight / 2; t.el.classList.toggle("flip", t.ax < 0); t.el.style.transform = `translate(${clamp(p[0] + (t.ax < 0 ? -w - 8 : 8), V.side ? W * .47 : 12, W - w - 12).toFixed(1)}px,${clamp(p[1], h + 12, H - h).toFixed(1)}px) translateY(-50%)`; });

  /* the figures in the words come from the same file as the dots */
  const tell = f => {
    const set = (id, v) => { const e = $("#" + id); if (e) e.textContent = v; }, up = D.filter(s => s.p > 0).length, down = D.filter(s => s.p < 0).length, day = iso => new Date(iso + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    set("term-n", nf(n)); set("term-n2", nf(n)); set("term-up", nf(up)); set("term-down", nf(down)); set("term-calm", nf(D.filter(s => Math.abs(s.p) < 2).length)); set("term-kept", nf(D.filter(s => s.kept).length)); set("term-strike", nf(O.k)); set("term-exp", day(O.e)); set("term-day", day(f.date));
  };

  const show = i => {
    chosen = i; dirty = true; if (i < 0) { card.hidden = true; return; }
    const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`; let name, sub, body, href, label;
    if (step === 3) { const c = cell(i); if (!c) return show(-1); const v = Math.round(result(c.S, c.d)), d = Math.round(c.d); name = `NIFTY at ${nf(c.S)}`; sub = d ? `${d} day${d > 1 ? "s" : ""} before expiry` : "On expiry day"; body = row(v < 0 ? "Loss" : "Profit", `<span class="${v < 0 ? "down" : "up"}">₹${nf(Math.abs(v))}</span>`) + row("Paid for the option", "₹" + nf(O.risk)); href = "#options"; label = "Open the options tool"; }
    else { const s = D[i], p = s.p; name = esc(s.name || s.sym); sub = esc(s.sector || s.sym); body = row("Price", `₹${nf(s.now, 2)} <span class="${p < 0 ? "down" : p > 0 ? "up" : ""}">${p < 0 ? "▼ " : p > 0 ? "▲ " : ""}${Math.abs(p).toFixed(2)}%</span>`) + row("Company value", `₹${s.value >= 1e5 ? nf(s.value / 1e5, 2) + " lakh" : nf(s.value)} Cr`) + (s.pe ? row("Price to earnings", nf(s.pe, 1) + "×") : "") + (s.yield ? row("Dividend yield", nf(s.yield, 2) + "%") : ""); href = "#" + encodeURIComponent(s.sym); label = `Open ${esc(s.sym)} in Finterm`; }
    card.innerHTML = `<button type="button" aria-label="Close">×</button><h3>${name}</h3><p>${sub}</p><dl>${body}</dl><a href="${APP}${href}" target="_blank" rel="noopener">${label}</a>`; card.hidden = false;
  };
  card.addEventListener("click", e => { if (e.target.closest("button")) { show(-1); pickBtn.focus({ preventScroll: true }); } });

  const draw = () => {
    V = look(); gl.clear(gl.COLOR_BUFFER_BIT); const view = q => { gl.useProgram(q.p); gl.uniform4f(q.u.cam, V.cy, V.sy, V.cp, V.sp); gl.uniform4f(q.u.view, V.dist, V.fx, V.ox, V.oy); gl.uniform1f(q.u.px, V.px); gl.uniform1f(q.u.mid, V.mid); }, mix = a => a[V.i] + (a[V.i + 1] - a[V.i]) * V.m;
    const at = (q, name, b, s, st, o) => { const l = q.a[name]; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, st, o); };
    for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i);
    if (mix(GRID) > .01) { view(line); at(line, "p", buf.grid, 2, 0, 0); gl.uniform1f(line.u.y, mix(FLOOR)); gl.uniform1f(line.u.on, mix(GRID)); gl.drawArrays(gl.LINES, 0, buf.gridN); gl.disableVertexAttribArray(line.a.p); }
    view(dots); at(dots, "a", buf[V.i], 4, 20, 0); at(dots, "ta", buf[V.i], 1, 20, 16); at(dots, "b", buf[V.i + 1], 4, 20, 0); at(dots, "tb", buf[V.i + 1], 1, 20, 16); at(dots, "own", buf.own, 1, 0, 0);
    gl.uniform1f(dots.u.k, V.f); gl.uniform1f(dots.u.seg, V.i); gl.uniform1f(dots.u.intro, intro); gl.uniform1f(dots.u.dpr, H * dpr / 2); gl.drawArrays(gl.POINTS, 0, n); drawTags();
    const s = chosen >= 0 ? chosen : hover, p = s >= 0 ? here(s) : null; ring.style.opacity = p ? 1 : 0; if (p) ring.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`;
  };
  const frame = now => {
    raf = 0; if (!seen || document.hidden) return; const gap = now - last, dt = Math.min(.05, gap / 1000 || .016); last = now;
    if (calmQ.matches) { if (T !== step || intro < 1) dirty = true; T = step; intro = 1; }
    else {
      if (step !== aim) { aim = step; trip = Math.max(1, Math.abs(step - T)); } if (T !== step) { const v = dt * trip / 1.8; T = step > T ? Math.min(step, T + v) : Math.max(step, T - v); dirty = true; }
      if (begun && intro < 1) { intro = Math.min(1, intro + dt / 2.2); dirty = true; if (intro === 1) setTimeout(() => { if (!touched && turning && step === 0) goTo(1); }, 2600); }
      if (turning && !held && chosen < 0) { spin += dt * .16; if (spin > Math.PI) spin -= 2 * Math.PI; sway = .17 * Math.sin(now / 4200); dirty = true; }
      if (gap > 45 && gap < 400) { if (++slow === 45) { slow = 0; if (cap > 1) { cap = cap > 1.25 ? 1.25 : 1; size(); } else if (turning) stopBtn.click(); } } else if (slow > 0) slow -= .5;
    }
    if (dirty) { dirty = false; draw(); } raf = requestAnimationFrame(frame);
  };
  const go = () => { if (!raf && D && gl) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  cv.addEventListener("pointerdown", e => { held = { x: e.clientX, y: e.clientY, d: drag, t: tilt, moved: false }; if (e.pointerType === "mouse") cv.setPointerCapture(e.pointerId); });
  cv.addEventListener("pointermove", e => {
    if (held) { const dx = e.clientX - held.x, dy = e.clientY - held.y; if (Math.hypot(dx, dy) > 6) held.moved = true; if (held.moved) { drag = held.d + dx * .006; if (e.pointerType === "mouse") tilt = clamp(held.t + dy * .003, -.35, .7); dirty = true; } }
    else if (e.pointerType === "mouse" && D) { const r = cv.getBoundingClientRect(), h = nearest(e.clientX - r.left, e.clientY - r.top, 13); if (h !== hover) { hover = h; dirty = true; cv.style.cursor = h < 0 ? "grab" : "pointer"; } }
  });
  const drop = e => { if (held && !held.moved && e.type === "pointerup" && D) { const r = cv.getBoundingClientRect(); show(nearest(e.clientX - r.left, e.clientY - r.top, e.pointerType === "mouse" ? 15 : 24)); } held = null; };
  cv.addEventListener("pointerup", drop); cv.addEventListener("pointercancel", drop); cv.addEventListener("pointerleave", () => { if (hover >= 0) { hover = -1; dirty = true; } });
  pickBtn.addEventListener("click", () => { if (!D) return; const pool = []; D.forEach((s, i) => { if (step === 3 ? cell(i) : step === 2 ? s.kept : s.value > 5000) pool.push(i); }); show(pool[Math.floor(Math.random() * pool.length)]); });
  stopBtn.addEventListener("click", () => { turning = !turning; stopBtn.textContent = turning ? "Stop turning" : "Keep turning"; });
  box.addEventListener("keydown", e => { if (e.key === "Escape" && !card.hidden) show(-1); });
  calmQ.addEventListener("change", () => { stopBtn.hidden = calmQ.matches; dirty = true; }); stopBtn.hidden = calmQ.matches;
  cv.addEventListener("webglcontextlost", e => { e.preventDefault(); D = null; still(); });

  const get = u => fetch(u).then(r => r.ok ? r.json() : Promise.reject(new Error(r.status)));
  const use = f => {
    D = Object.entries(f.stocks).map(([sym, x]) => ({ sym, now: x[0], was: x[1], value: x[2] || 0, pe: x[3], yield: x[4], name: x[5], sector: x[6], p: (x[0] / x[1] - 1) * 100, range: x[7] > x[8] ? clamp((x[0] - x[8]) / (x[7] - x[8]), 0, 1) : .5 })).filter(s => s.now > 0 && s.was > 0);
    n = D.length; O = option(f.options); if (n < 1000 || !(O.risk > 0) || !isFinite(O.v)) throw new Error("data"); pos = arrange(); return f;
  };
  const start = () => {
    gl = lowData ? null : cv.getContext("webgl", { alpha: false, antialias: true, powerPreference: "low-power" }); if (!gl) return still();
    Promise.all([get(APP + "data/stocks.json"), get(APP + "data/options.json")]).then(([s, o]) => { box.dataset.feed = "live"; return use({ date: s.date, stocks: s.stocks, options: o }); }).catch(() => get("data/terminal.json").then(f => { box.dataset.feed = "saved"; return use(f); })).then(f => {
      setup(); tell(f); makeTags(); size(); T = aim = step; if (T) intro = 1; box.classList.add("ready");
      new ResizeObserver(size).observe(cv); new IntersectionObserver(es => { const e = es[es.length - 1]; seen = e.isIntersecting; if (e.intersectionRatio >= .4) begun = true; if (seen) go(); }, { threshold: [0, .4] }).observe(box); document.addEventListener("visibilitychange", go);
      box.api = { get: () => ({ T, step, intro, n, seen, turning, chosen, cap, V }), here, D, O, show, cell, result, pos };   /* for the checking scripts */
    }).catch(e => { console.warn("terminal", e.message); D = null; still(); });
  };
  const near = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { near.disconnect(); start(); } }, { rootMargin: "900px 0px" }); near.observe(box);
})();
