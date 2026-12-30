/* The loan book in 3D, one screen after the projects: every loan in the ECL practice book is one dot. data/loans.bin is packed from RISK-PROJECTS/ecl-reserve-walk/output.
   Four steps, one button each: 0 the whole book in March, 1 sorted by stage, 2 the same groups in June, 3 the June reserve as a tower.
   Nothing is downloaded until the section is close. Plain WebGL, no library. Without WebGL (or on Data Saver) a still picture stands in and the steps still work. */
(() => {
  const book = document.getElementById("book"); if (!book) return;
  const $ = s => book.querySelector(s);
  const cv = $("canvas"), ring = $(".book-ring"), card = $(".book-loan"), tagBox = $(".book-tags"), pickBtn = $("#book-pick"), stopBtn = $("#book-stop");
  const steps = [...book.querySelectorAll(".loan-step")], stepBtns = [...book.querySelectorAll("[data-step]")];
  const calmQ = matchMedia("(prefers-reduced-motion: reduce)"), conn = navigator.connection;
  const lowData = !!(conn && (conn.saveData || /2g/.test(conn.effectiveType || "")));

  let step = 0, begun = false, touched = false, dirty = true;
  const goTo = k => { step = k; dirty = true; steps.forEach((s, i) => s.classList.toggle("on", i === k)); stepBtns.forEach((b, i) => b.setAttribute("aria-pressed", String(i === k))); };
  stepBtns.forEach((b, i) => b.addEventListener("click", () => { touched = true; goTo(i); }));
  book.addEventListener("pointerdown", () => { touched = true; });

  const still = () => book.classList.add("still");
  let gl = null;

  const SEG = ["Home loan", "Loan against property", "Car loan", "Personal loan", "Credit card"], REG = ["North", "South", "East", "West"], GROUP = ["", "Healthy", "Slipping", "In default"];
  const GOLD = Math.PI * (3 - Math.sqrt(5)), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = x => x * x * (3 - 2 * x);
  const MID = [null, [-.6, 1.75, 0], [1.75, -.95, .3], [3.0, -2.95, .5]], DOT = .0345;   /* where each group sits, and the gap between its dots */
  const TOWER = { r: 1.12, y: -3.05, h: 6.1 };

  let n = 0, L = null, pos = null, buf = [], prog = null, ringN = 180;

  const read = ab => {
    const v = new DataView(ab), N = v.getUint32(0, true), lim = [4, 8, 12, 16].map(o => v.getFloat32(o, true)); let at = 20;
    const u16 = (a, b) => { const o = new Float32Array(N); for (let i = 0; i < N; i++, at += 2) { const q = v.getUint16(at, true); o[i] = q ? Math.exp(a + (q - 1) / 65534 * (b - a)) : 0; } return o; };
    const u8 = () => { const o = new Uint8Array(ab, at, N); at += N; return o; };
    const e1 = u16(lim[0], lim[1]), e2 = u16(lim[0], lim[1]), ead = u16(lim[2], lim[3]), pd = new Float32Array(N); for (let i = 0; i < N; i++, at += 2) pd[i] = v.getUint16(at, true) / 65535; const kind = u8(), st = u8(), late = u8();
    return { N, e1, e2, ead, kind, pd, late, s1: st.map(x => x & 3), s2: st.map(x => x >> 2 & 3), lim };
  };

  /* one row per loan and arrangement: x, y, z, size (0 = not in the book then), stage */
  const arrange = () => {
    const rnd = (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
    const P = [0, 1, 2, 3].map(() => new Float32Array(n * 5)), put = (a, i, x, y, z, s, st) => P[a].set([x, y, z, s, st], i * 5);
    const norm = e => Math.max(0, (Math.log(e) - L.lim[0]) / (L.lim[1] - L.lim[0])), big = i => (Math.log(L.ead[i]) - L.lim[2]) / (L.lim[3] - L.lim[2]);
    const ids = [...Array(n).keys()], march = ids.filter(i => L.s1[i]), june = ids.filter(i => L.s2[i]);

    march.sort((a, b) => L.e1[b] / L.ead[b] - L.e1[a] / L.ead[a]).forEach((i, k) => {
      const r = 5.1 * Math.sqrt((k + .5) / march.length), a = k * GOLD;
      put(0, i, r * Math.cos(a), 5.2 * norm(L.e1[i]) ** 2.2 - 1.1, r * Math.sin(a), .030 + .040 * big(i) ** 2, L.s1[i]);
    });
    [[1, march, L.s1, L.e1], [2, june, L.s2, L.e2]].forEach(([a, list, st, e]) => [1, 2, 3].forEach(g => {
      list.filter(i => st[i] === g).sort((x, y) => e[y] / L.ead[y] - e[x] / L.ead[x]).forEach((i, k) => {
        const r = DOT * Math.sqrt(k + .5), t = k * GOLD, m = MID[g];
        put(a, i, m[0] + r * Math.cos(t), m[1] + .5 * norm(e[i]) ** 3, m[2] + r * Math.sin(t), g === 1 ? .030 : g === 2 ? .038 : .055, g);
      });
    }));
    let sum = 0; const total = june.reduce((s, i) => s + L.e2[i], 0); L.total = total; L.band = [];
    [1, 2, 3].forEach(g => {
      const from = sum;
      june.filter(i => L.s2[i] === g).sort((x, y) => L.e2[x] - L.e2[y]).map(i => [i, rnd()]).sort((x, y) => x[1] - y[1]).forEach(([i], k) => {
        const e = L.e2[i], r = TOWER.r * Math.sqrt(rnd()), t = k * GOLD;
        put(3, i, r * Math.cos(t), TOWER.y + TOWER.h * (sum + e / 2) / total, r * Math.sin(t), clamp(.080 * Math.cbrt(e), .020, .24), g); sum += e;
      });
      L.band[g] = [from / total, sum / total];
    });
    /* loans that join fly in from above, loans that leave sink away; both are invisible at the far end */
    for (let i = 0; i < n; i++) {
      if (!L.s1[i]) for (const a of [0, 1]) { const o = 2 * n * 0 + i * 5; P[a].set([P[2][o] * 1.6, P[2][o + 1] + 3.5 + rnd() * 2, P[2][o + 2] * 1.6, 0, L.s2[i]], o); }
      if (!L.s2[i]) for (const a of [2, 3]) { const o = i * 5; P[a].set([P[1][o], P[1][o + 1] - 3 - rnd() * 2, P[1][o + 2], 0, L.s1[i]], o); }
    }
    /* own: a random number per loan (order and swirl), and 1 for the loans that move from slipping into default */
    const own = new Float32Array(n * 2); for (let i = 0; i < n; i++) { own[i * 2] = rnd(); own[i * 2 + 1] = L.s1[i] === 2 && L.s2[i] === 3 ? 1 : 0; }
    L.own = own; return P;
  };

  const VS = `precision highp float;
attribute vec4 a,b; attribute float sa,sb; attribute vec2 own;
uniform float k,seg,intro,px,dpr; uniform vec4 cam; uniform vec4 view; uniform float mid;
varying vec4 col;
vec3 hue(float s){return s<1.5?vec3(.36,.60,.95):s<2.5?vec3(1.,.62,.16):vec3(1.,.27,.30);}
void main(){
  float late=own.y>.5?.62+.38*own.x:own.x*.55, w=own.y>.5?.0:.45;
  float m=seg>.5&&seg<1.5?clamp((k-late*.62)/.38,0.,1.):clamp(k*1.55-own.x*.55,0.,1.);
  float e=own.y>.5&&seg>.5&&seg<1.5?m*m:m*m*(3.-2.*m), hop=sin(3.14159*m);
  vec3 p=mix(a.xyz,b.xyz,e); float an=own.x*40.; float amp=seg<.5?.55:seg<1.5?.22:.8;
  if(own.y<.5||seg>1.5||seg<.5)p+=hop*amp*vec3(cos(an),.7*sin(an*1.7),sin(an));
  float size=mix(a.w,b.w,e), on=mix(step(.001,a.w),step(.001,b.w),e);
  vec3 c=mix(hue(sa),hue(sb),e);
  float hot=own.y*(seg<.5?0.:seg<1.5?smoothstep(0.,.35,k):1.-k);
  c=mix(c,vec3(1.,.93,.86),hot*.75*(seg>.5&&seg<1.5?1.-.6*m*m:.4)); size*=1.+hot*.9;
  float drop=clamp(intro*1.9-own.x*.9,0.,1.); drop=1.-pow(1.-drop,3.); p.y+=(1.-drop)*(4.+own.x*5.); on*=drop;
  p.y-=mid;
  vec3 q=vec3(p.x*cam.x+p.z*cam.y,p.y,-p.x*cam.y+p.z*cam.x);
  float y=q.y*cam.z-q.z*cam.w, z=q.y*cam.w+q.z*cam.z, d=view.x-z;
  gl_Position=vec4(view.y*q.x/d+view.z,px*y/d+view.w,0.,1.);
  if(d<.3||on<.01)gl_Position=vec4(3.,3.,0.,1.);
  float s=size*px*dpr/d; gl_PointSize=clamp(s*2.6,2.,140.);
  float far=mix(1.,.38,smoothstep(view.x-3.5,view.x+5.,d));
  float g=mix(sa,sb,e), base=g<1.5?.62:.92; base*=mix(1.,g<1.5?.36:g<2.5?.42:.85,seg>1.5?e:0.);
  col=vec4(c,on*far*mix(base,1.,hot)*clamp(s*2.6/2.6,.35,1.));
}`, FS = `precision mediump float; varying vec4 col;
void main(){float d=length(gl_PointCoord-.5)*2.; if(d>1.)discard; float c=smoothstep(.55,.30,d), g=1.-d; gl_FragColor=vec4(col.rgb*(c+g*g*.38)*col.a,1.);}`;
  const setup = () => {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) || "shader"); return o; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("link"); gl.useProgram(prog);
    const mk = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; };
    buf = pos.map(mk); buf.own = mk(L.own);
    prog.a = Object.fromEntries(["a", "b", "sa", "sb", "own"].map(x => [x, gl.getAttribLocation(prog, x)])); prog.u = Object.fromEntries(["k", "seg", "intro", "px", "dpr", "cam", "view", "mid"].map(x => [x, gl.getUniformLocation(prog, x)]));
    Object.values(prog.a).forEach(x => gl.enableVertexAttribArray(x));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(.027, .067, .106, 1);
  };

  /* camera for each arrangement: pitch, distance, height it looks at */
  const CAM = [[.42, 12.2, .25], [.36, 12.6, -.35], [.36, 12.6, -.35], [.17, 11.6, 0]];
  let aim = 0, trip = 1, W = 0, H = 0, dpr = 1, cap = 2, T = 0, goal = 0, intro = 0, spin = 0, sway = 0, drag = 0, tilt = 0, held = null, turning = true, seen = false, slow = 0, last = 0, chosen = -1, hover = -1, V = null;
  const size = () => {
    W = cv.clientWidth; H = cv.clientHeight; dpr = Math.min(devicePixelRatio || 1, cap, W < 700 ? 1.75 : 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); gl.viewport(0, 0, cv.width, cv.height); dirty = true;
  };
  const target = () => step;

  const look = () => {
    const i = Math.min(2, Math.floor(T)), f = T - i, m = smooth(f), c = CAM[i].map((v, j) => v + (CAM[i + 1][j] - v) * m), wide = W / H;
    /* leave room for the text: beside it on a computer, below it on a phone */
    const side = wide > 1.05, F = 2.75, go = a => a[i] + (a[i + 1] - a[i]) * m, w = go(side ? [10.6, 10.2, 10.2, 4.6] : [10.6, 8.8, 8.8, 4.6]), h = go(side ? [5, 6.6, 6.6, 6.8] : [6, 7.4, 7.4, 7]);
    const dist = Math.max(c[1] * (side ? 1 : 1.12), w * F / (2 * wide * (side ? .48 : .94)) + (side ? 0 : 1.5), h * F / (2 * (side ? .88 : H < 700 ? .34 : .37)));
    const yaw = spin * (1 - smooth(clamp(T, 0, 1))) + sway * smooth(clamp(T, 0, 1)) + drag, pitch = clamp(c[0] + tilt, .02, 1.2);
    return { i, f, cy: Math.cos(yaw), sy: Math.sin(yaw), cp: Math.cos(pitch), sp: Math.sin(pitch), dist, px: F, fx: F / wide, ox: side ? go([.50, .47, .47, .42]) : go([0, -.02, -.02, -.16]), oy: side ? go([-.06, 0, 0, -.03]) : .47, side, mid: c[2] };
  };
  const project = (x, y, z) => {
    y -= V.mid; const qx = x * V.cy + z * V.sy, qz = -x * V.sy + z * V.cy, yy = y * V.cp - qz * V.sp, zz = y * V.sp + qz * V.cp, d = V.dist - zz;
    return [(V.fx * qx / d + V.ox + 1) / 2 * W, (1 - V.px * yy / d - V.oy) / 2 * H, d];
  };
  /* where a loan is right now: the same sums as the shader */
  const here = i => {
    const { i: s, f } = V, A = pos[s], B = pos[s + 1], o = i * 5, r = L.own[i * 2], fall = L.own[i * 2 + 1];
    const late = fall ? .62 + .38 * r : r * .55, m = s === 1 ? clamp((f - late * .62) / .38, 0, 1) : clamp(f * 1.55 - r * .55, 0, 1), e = fall && s === 1 ? m * m : smooth(m), hop = fall && s === 1 ? 0 : Math.sin(Math.PI * m) * [.55, .22, .8][s];
    if ((e < .5 ? A : B)[o + 3] === 0) return null;
    return project(A[o] + (B[o] - A[o]) * e + hop * Math.cos(r * 40), A[o + 1] + (B[o + 1] - A[o + 1]) * e + hop * .7 * Math.sin(r * 68), A[o + 2] + (B[o + 2] - A[o + 2]) * e + hop * Math.sin(r * 40));
  };
  const nearest = (x, y, reach) => {
    let best = -1, bd = reach * reach; if (!V) return best;
    for (let i = 0; i < n; i++) { const p = here(i); if (!p) continue; const d = (p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - V.dist) * 4; if (d < bd && (p[0] - x) ** 2 + (p[1] - y) ** 2 < reach * reach) { bd = d; best = i; } }
    return best;
  };

  /* labels that stick to the 3D groups */
  const cr = v => "₹" + (v / 100).toFixed(2) + " Cr", num = v => v.toLocaleString("en-IN"); let tags = [];
  const makeTags = () => {
    const count = (st, g) => st.reduce((s, x) => s + (x === g), 0), res = g => L.e2.reduce((s, e, i) => s + (L.s2[i] === g ? e : 0), 0);
    const add = (at, x, y, z, a, b, g) => { const el = document.createElement("div"); el.className = "tag g" + g; el.innerHTML = `<b>${a}</b><span>${b}</span>`; tagBox.appendChild(el); tags.push({ at, x, y, z, el, g }); };
    [1, 2, 3].forEach(g => { const m = MID[g], edge = DOT * Math.sqrt(count(L.s2, g)); [[1, L.s1], [2, L.s2]].forEach(([at, st]) => add(at, m[0] + (g === 1 ? edge * .62 : edge + .12), m[1] + (g === 1 ? .95 : .12), m[2], num(count(st, g)), GROUP[g].toLowerCase(), g)); });
    [1, 2, 3].forEach(g => add(3, "side", TOWER.y + TOWER.h * (L.band[g][0] + L.band[g][1]) / 2, 0, cr(res(g)), GROUP[g].toLowerCase(), g));
    L.march = L.e1.reduce((s, e) => s + e, 0);
  };
  const drawTags = () => tags.forEach(t => {
    const o = clamp(1 - Math.abs(T - t.at) * 5, 0, 1); t.el.style.opacity = o; if (!o) return;
    let p; if (t.x === "side") { p = project(0, t.y, 0); p[0] += V.px * (TOWER.r + .22) / V.dist * H / 2; }
    else if (V.side) { p = project(t.x, t.y, t.z); p[1] = Math.max(p[1], 34); }
    else if (t.g === 1) { p = project(MID[1][0], MID[1][1], 0); p[1] = Math.max(34, p[1] - V.px * 1.75 / V.dist * H / 2); }
    else { const m = MID[t.g]; p = project(m[0], m[1], m[2]); p[0] -= V.px * (m[0] - t.x + 2 * (t.x - m[0]) + .15) / V.dist * H / 2 + t.el.offsetWidth; }
    t.el.classList.toggle("flip", !V.side && t.g > 1 && t.at < 3);
    t.el.style.transform = `translate(${Math.min(p[0], W - t.el.offsetWidth - 12).toFixed(1)}px,${p[1].toFixed(1)}px) translateY(-50%)`;
  });

  const rupee = lakh => { const r = lakh * 1e5; return lakh >= 100 ? "₹" + (lakh / 100).toFixed(2) + " Cr" : lakh >= 1 ? "₹" + lakh.toFixed(1) + " lakh" : "₹" + num(r >= 1000 ? Math.round(r / 100) * 100 : Math.round(r / 10) * 10); };
  const show = i => {
    chosen = i; dirty = true; if (i < 0) { card.hidden = true; return; }
    const id = i < 14400 ? "L" + (100000 + i) : "N" + (900000 + i - 14400), a = L.s1[i], b = L.s2[i], row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    card.innerHTML = `<button type="button" aria-label="Close loan ${id}">×</button><h3>${SEG[L.kind[i] & 7]}, ${REG[L.kind[i] >> 3]}</h3><p>Practice loan ${id}</p><dl>`
      + row("Amount at risk", rupee(L.ead[i])) + row("Days late", L.late[i] === 255 ? "255 or more" : L.late[i]) + (b === 3 || (!b && a === 3) ? "" : row("Chance of default in a year", L.pd[i] < .001 ? "Under 0.1%" : (L.pd[i] * 100).toFixed(1) + "%"))
      + row("March", a ? `${GROUP[a]}, reserve ${rupee(L.e1[i])}` : "Not lent yet") + row("June", b ? `${GROUP[b]}, reserve ${rupee(L.e2[i])}` : a === 3 ? "Written off" : "Closed") + "</dl>";
    card.hidden = false;
  };
  card.addEventListener("click", e => { if (e.target.closest("button")) { show(-1); pickBtn.focus({ preventScroll: true }); } });

  const frame = now => {
    raf = 0; if (!seen || document.hidden) return;
    const dt = Math.min(.05, (now - last) / 1000 || .016), gap = now - last; last = now; const calm = calmQ.matches;
    goal = target();
    if (calm) { const r = Math.round(goal); if (r !== T) dirty = true; T = r; intro = 1; }
    else {
      /* the fall into default gets longer, because it is the part worth watching */
      if (T !== goal) { if (goal !== aim) { aim = goal; trip = Math.max(1, Math.abs(goal - T)); } const v = dt * trip / (trip === 1 && T >= 1 && goal === 2 ? 3 : 1.7); T = goal > T ? Math.min(goal, T + v) : Math.max(goal, T - v); dirty = true; }
      if (begun && intro < 1) { intro = Math.min(1, intro + dt / 2.6); dirty = true; if (intro === 1) setTimeout(() => { if (!touched && turning && step === 0) goTo(1); }, 2200); }
      if (turning && !held) { spin += dt * .085; sway = .16 * Math.sin(now / 4200); dirty = true; }
      if (!held && T > .6 && Math.abs(drag) > .001) { drag *= Math.exp(-dt * .5); dirty = true; }
      /* struggling device: first draw fewer pixels, then stop turning by itself */
      if (gap > 45 && gap < 400) { if (++slow === 45) { slow = 0; if (cap > 1) { cap = cap > 1.25 ? 1.25 : 1; size(); } else if (turning) stopBtn.click(); } } else if (slow > 0) slow -= .5;
    }
    if (dirty) {
      dirty = false; V = look();
      gl.clear(gl.COLOR_BUFFER_BIT); const u = prog.u, at = prog.a, bind = (b, p, s) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf[b]); gl.vertexAttribPointer(p, 4, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(s, 1, gl.FLOAT, false, 20, 16); };
      bind(V.i, at.a, at.sa); bind(V.i + 1, at.b, at.sb); gl.bindBuffer(gl.ARRAY_BUFFER, buf.own); gl.vertexAttribPointer(at.own, 2, gl.FLOAT, false, 0, 0);
      gl.uniform1f(u.k, V.f); gl.uniform1f(u.seg, V.i); gl.uniform1f(u.intro, intro); gl.uniform1f(u.px, V.px); gl.uniform1f(u.dpr, H * dpr / 2); gl.uniform1f(u.mid, V.mid);
      gl.uniform4f(u.cam, V.cy, V.sy, V.cp, V.sp); gl.uniform4f(u.view, V.dist, V.fx, V.ox, V.oy); gl.drawArrays(gl.POINTS, 0, n);
      drawTags();
      const s = chosen >= 0 ? chosen : hover, p = s >= 0 ? here(s) : null; ring.style.opacity = p ? 1 : 0; if (p) ring.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`;
    }
    raf = requestAnimationFrame(frame);
  };
  let raf = 0; const go = () => { if (!raf && L) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  /* drag to turn, tap to read one loan. Up and down stays with the page on touch, so scrolling never gets stuck. */
  cv.addEventListener("pointerdown", e => { held = { x: e.clientX, y: e.clientY, d: drag, t: tilt, moved: false }; if (e.pointerType === "mouse") cv.setPointerCapture(e.pointerId); });
  cv.addEventListener("pointermove", e => {
    if (held) { const dx = e.clientX - held.x, dy = e.clientY - held.y; if (Math.hypot(dx, dy) > 6) held.moved = true; if (held.moved) { drag = held.d + dx * .006; if (e.pointerType === "mouse") tilt = clamp(held.t + dy * .003, -.35, .7); dirty = true; } }
    else if (e.pointerType === "mouse" && L) { const r = cv.getBoundingClientRect(), h = nearest(e.clientX - r.left, e.clientY - r.top, 14); if (h !== hover) { hover = h; dirty = true; cv.style.cursor = h < 0 ? "grab" : "pointer"; } }
  });
  const drop = e => { if (held && !held.moved && e.type === "pointerup" && L) { const r = cv.getBoundingClientRect(); show(nearest(e.clientX - r.left, e.clientY - r.top, e.pointerType === "mouse" ? 16 : 26)); } held = null; };
  cv.addEventListener("pointerup", drop); cv.addEventListener("pointercancel", drop); cv.addEventListener("pointerleave", () => { if (hover >= 0) { hover = -1; dirty = true; } });
  pickBtn.addEventListener("click", () => {
    if (!L) return; const late = step > 1, pool = []; for (let i = 0; i < n; i++) if ((late ? L.s2 : L.s1)[i] && (step > 0 ? L.own[i * 2 + 1] : (late ? L.s2 : L.s1)[i] > 1)) pool.push(i);
    show(pool[Math.floor(Math.random() * pool.length)]);
  });
  stopBtn.addEventListener("click", () => { turning = !turning; stopBtn.textContent = turning ? "Stop turning" : "Keep turning"; });
  book.addEventListener("keydown", e => { if (e.key === "Escape" && !card.hidden) show(-1); });
  calmQ.addEventListener("change", () => { stopBtn.hidden = calmQ.matches; dirty = true; }); stopBtn.hidden = calmQ.matches;
  cv.addEventListener("webglcontextlost", e => { e.preventDefault(); L = null; still(); });

  const start = () => {
  gl = lowData ? null : cv.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" }); if (!gl) return still();
  fetch("data/loans.bin").then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(ab => {
    L = read(ab); n = L.N; pos = arrange(); setup(); makeTags(); size(); T = step; if (T) intro = 1;
    book.classList.add("ready");
    new ResizeObserver(size).observe(cv); new IntersectionObserver(es => { const e = es[es.length - 1]; seen = e.isIntersecting; if (e.intersectionRatio >= .4) begun = true; if (seen) go(); }, { threshold: [0, .4] }).observe(book);
    document.addEventListener("visibilitychange", go); go();
    book.api = { get: () => ({ T, step, intro, n, seen, turning, chosen, cap, V }), here, L, show };   /* for the checking scripts */
  }).catch(() => { L = null; still(); });
  };
  const near = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { near.disconnect(); start(); } }, { rootMargin: "900px 0px" }); near.observe(book);
})();
