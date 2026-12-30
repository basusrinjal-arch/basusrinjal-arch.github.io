/* The opening: the NIFTY 50 as a city, drawn from the same nightly NSE file as Finterm India.
   One tower per company. Height is company value; colour is the last day's move; the share of lit windows is where the price sits in its one-year range.
   "Day's move" redraws the same towers with height as the move, so companies that fell go below the street.
   Plain WebGL2, no library. Without it (or on Data Saver) the page shows a still picture instead. */
(() => {
  const city = document.getElementById("city"); if (!city) return;
  const $ = s => city.querySelector(s), header = document.querySelector("header.top"), cv = $("canvas"), card = $(".city-card"), tagBox = $(".city-tags"), say = $("#city-day"), stopBtn = $("#city-stop"), views = [...city.querySelectorAll("[data-view]")];
  const FEED = "https://basusrinjal-arch.github.io/finterm-india/data/stocks.json", APP = "https://basusrinjal-arch.github.io/finterm-india/";
  const calmQ = matchMedia("(prefers-reduced-motion: reduce)"), conn = navigator.connection, lowData = !!(conn && (conn.saveData || /2g/.test(conn.effectiveType || "")));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = x => x * x * (3 - 2 * x), nf = (v, d = 2) => v.toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const pct = r => (r.now / r.was - 1) * 100, move = p => (p > 0 ? "▲ " : p < 0 ? "▼ " : "") + Math.abs(p).toFixed(2) + "%", dir = p => p.toFixed(2) == 0 ? "flat" : p > 0 ? "up" : "down";

  const overTop = () => header.classList.toggle("over", city.getBoundingClientRect().bottom > 64);
  addEventListener("scroll", overTop, { passive: true }); addEventListener("resize", overTop); overTop();

  let rows = [], gl = null, W = 0, H = 0, dpr = 1, cap = 2, V = null, raf = 0, last = 0, seen = true, dirty = true, turning = true, slow = 0, clock = 0;
  let spin = -.62, drag = 0, tilt = 0, held = null, view = 0, goal = 0, chosen = -1, hover = -1, tags = [];

  const parse = (date, index, list) => ({ date, index, rows: list.map(([sym, name, sector, now, was, value, pe, hi, lo]) => ({ sym, name, sector, now, was, value, pe, hi, lo })).filter(r => r.now > 0 && r.was > 0 && r.value > 0) });
  const fromFeed = f => parse(f.date, f.index["^NSEI"].slice(2, 4), f.nifty50.map(([s, n, sec]) => { const x = f.stocks[s] || []; return [s, n, sec, x[0], x[1], x[2], x[3], x[7], x[8]]; }));

  /* one sentence that works without the picture */
  const tell = d => {
    const up = d.rows.filter(r => dir(pct(r)) === "up").length, down = d.rows.filter(r => dir(pct(r)) === "down").length, p = (d.index[0] / d.index[1] - 1) * 100;
    const day = new Date(d.date + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    say.innerHTML = `At the close on ${day}, <b class="up">${up} rose</b> and <b class="down">${down} fell</b>. NIFTY 50: ${nf(d.index[0])} <span class="${dir(p)}">${move(p)}</span>`;
    city.dataset.day = dir(p);
  };

  /* biggest sector in the middle, then round and outward, so companies of one sector stand together */
  const plan = () => {
    const by = {}; rows.forEach(r => (by[r.sector] = by[r.sector] || []).push(r));
    const order = Object.values(by).sort((a, b) => b.reduce((s, r) => s + r.value, 0) - a.reduce((s, r) => s + r.value, 0)).flatMap(g => g.sort((a, b) => b.value - a.value));
    const cells = []; let x = 0, z = 0, dx = 1, dz = 0, run = 1, left = 1, turn = 0; while (cells.length < order.length) { cells.push([x, z]); x += dx; z += dz; if (!--left) { [dx, dz] = [-dz, dx]; if (++turn % 2 === 0) run++; left = run; } }
    const top = Math.max(...rows.map(r => r.value)), far = Math.max(1, ...rows.map(r => Math.abs(pct(r))));
    order.forEach((r, i) => { r.x = cells[i][0] * 1.02; r.z = cells[i][1] * 1.02; r.h = [6.4 * r.value / top, 3.1 * pct(r) / far]; r.at = Math.hypot(r.x, r.z); r.lit = r.hi > r.lo ? clamp((r.now - r.lo) / (r.hi - r.lo), 0, 1) : .5; });
    rows = order;
  };

  const HALF = .335, VS = `#version 300 es
precision highp float; in vec3 p; in vec3 n; in vec2 at; in vec4 d; in vec2 e;
uniform float k,rise,flip,mid; uniform vec4 cam,view; uniform float F; uniform vec2 pick; out vec3 w; out vec3 nn; out vec2 uv; flat out vec4 dd; flat out vec2 ee; out float dep; flat out float tall; out vec2 uvTop;
void main(){
  float g=clamp(rise*1.7-length(at)*.13,0.,1.); g=1.-pow(1.-g,4.); float h=mix(d.x,d.y,k)*g; h=sign(h)*max(abs(h),.03);
  vec3 q=vec3(at.x+p.x*${HALF},p.y*h,at.y+p.z*${HALF}); uv=vec2(abs(n.x)>.5?p.z:p.x,q.y); w=q; uvTop=p.xz; nn=n; dd=d; ee=e; tall=h;
  q.y=q.y*flip-mid; vec3 r=vec3(q.x*cam.x+q.z*cam.y,q.y,-q.x*cam.y+q.z*cam.x); float y=r.y*cam.z-r.z*cam.w,z=r.y*cam.w+r.z*cam.z,c=view.x-z; dep=c;
  gl_Position=vec4(view.y*r.x+view.z*c,F*y+view.w*c,(80.5*c-80.)/79.5,c);
}`, FS = `#version 300 es
precision highp float; in vec3 w; in vec3 nn; in vec2 uv; flat in vec4 dd; flat in vec2 ee; in float dep; flat in float tall; in vec2 uvTop; uniform float dim,far,flip; uniform vec2 pick; out vec4 o;
float rnd(vec3 v){return fract(sin(dot(v,vec3(12.99,78.23,37.71)))*43758.55);}
void main(){
  float m=dd.z,s=smoothstep(0.,1.,abs(m)); vec3 tint=(m>0.?vec3(.08,.93,.60):m<0.?vec3(1.,.22,.24):vec3(.45,.60,.78))*(.72+.38*s);
  vec3 base=vec3(.030,.062,.092),c; float top=abs(nn.y);
  if(top>.5){ vec2 r=smoothstep(.80,.86,abs(uvTop)); c=mix(base*1.6+tint*.16,tint,max(max(r.x,r.y),.25+.5*s)); }
  else{
    vec2 g=vec2((uv.x*.5+.5)*5.,abs(uv.y)/.125); vec2 id=floor(g),f=fract(g),aa=fwidth(g); float side=dot(nn,vec3(3.,0.,7.));
    float win=smoothstep(.16-aa.x,.16+aa.x,f.x)*smoothstep(.84+aa.x,.84-aa.x,f.x)*smoothstep(.22-aa.y,.22+aa.y,f.y)*smoothstep(.78+aa.y,.78-aa.y,f.y); win=mix(win,.36,clamp(max(aa.x,aa.y)*1.2-.45,0.,1.));
    float on=step(rnd(vec3(id,ee.x*7.+side)),dd.w),warm=.55+.45*rnd(vec3(id.yx,side+ee.x)); float shade=.72+.28*abs(nn.x);
    c=base*(1.+.9*shade)+tint*.055; c+=win*mix(vec3(.030,.055,.08),tint*warm*1.18+.13*warm,on)*shade;
    float edge=smoothstep(.985-fwidth(uv.x)*1.4,.985,abs(uv.x)); c+=tint*edge*.7; c+=tint*.75*exp(-(abs(tall)-abs(w.y))*9.)*(.5+.5*s);
  }
  float fog=smoothstep(far-5.,far+11.,dep); c=mix(c,vec3(.035,.075,.115),fog*.72);
  float me=pick.x<0.?1.:abs(ee.x-pick.x)<.5?1.35:.34; c*=me; o=vec4(c*dim*(flip<0.?exp(-abs(w.y)*.75):1.),1.);
}`, GV = `#version 300 es
precision highp float; in vec2 p; uniform vec3 spot; uniform float size,mid,F; uniform vec4 cam,view; out vec2 u; out vec2 w; out float dep;
void main(){u=p; w=spot.xz+p*size; vec3 r=vec3(w.x*cam.x+w.y*cam.y,spot.y-mid,-w.x*cam.y+w.y*cam.x); float y=r.y*cam.z-r.z*cam.w,z=r.y*cam.w+r.z*cam.z,c=view.x-z; dep=c; gl_Position=vec4(view.y*r.x+view.z*c,F*y+view.w*c,(80.5*c-80.)/79.5,c);}`, GF = `#version 300 es
precision highp float; in vec2 u; in vec2 w; in float dep; uniform vec4 tone; uniform float road; out vec4 o;
void main(){ float r=length(u); if(road<.5){float g=max(0.,1.-r); o=vec4(tone.rgb*g*g*tone.a,0.); return;}
  vec2 q=abs(fract(w/1.02)-.5),a=fwidth(w/1.02); float line=max(smoothstep(.012+a.x,.012,abs(q.x-.0)),smoothstep(.012+a.y,.012,abs(q.y-.0))); float fade=smoothstep(1.,.35,r);
  o=vec4(vec3(.027,.067,.106)*tone.a*fade+vec3(.20,.36,.50)*line*.42*fade,tone.a*fade); }`;

  let box = null, flat = null, buf = null, vao = null, gvao = null, count = 0;
  const make = (v, f) => {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u };
  };
  const setup = () => {
    box = make(VS, FS); flat = make(GV, GF); buf = gl.createBuffer(); vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    [["p", 3, 0], ["n", 3, 12], ["at", 2, 24], ["d", 4, 32], ["e", 2, 48]].forEach(([n, s, o]) => { const l = gl.getAttribLocation(box.p, n); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 56, o); } });
    gvao = gl.createVertexArray(); gl.bindVertexArray(gvao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); const l = gl.getAttribLocation(flat.p, "p"); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
  };
  const fill = () => {
    const out = [], faces = [[[1, 0, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0]], [[0, 0, -1], [1, 0, 0]]];
    rows.forEach((r, i) => {
      const m = clamp(pct(r) / 2.2, -1, 1), rest = [r.x, r.z, r.h[0], r.h[1], dir(pct(r)) === "flat" ? 0 : m, .08 + .84 * r.lit, i, r.x], v = (p, n) => out.push(...p, ...n, ...rest);
      faces.forEach(([n, t]) => { const c = (a, y) => [n[0] + t[0] * a, y, n[2] + t[2] * a]; [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]].forEach(([a, y]) => v(c(a, y), n)); });
      [1, 0].forEach(y => [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => v([a, y, b], [0, 1, 0])));
    });
    count = out.length / 14; gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
    tagBox.textContent = ""; tags = [];
    const size = [...rows].sort((a, b) => b.value - a.value).slice(0, 6), moves = [...rows].sort((a, b) => pct(b) - pct(a)), ends = [...moves.slice(0, 3), ...moves.slice(-3).reverse()];
    [size, ends].forEach((list, v) => list.forEach(r => { const el = document.createElement("div"); el.className = "ctag " + dir(pct(r)); el.innerHTML = `<b>${esc(r.sym)}</b> <span>${move(pct(r))}</span>`; tagBox.appendChild(el); tags.push({ v, r, el }); }));
    dirty = true;
  };

  const size = () => { W = cv.clientWidth; H = cv.clientHeight; dpr = Math.min(devicePixelRatio || 1, cap, W < 700 ? 1.75 : 2); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); dirty = true; };
  const look = () => {
    const wide = W / H, side = wide > 1.05, F = 2.75, k = smooth(view), yaw = spin + drag, pitch = clamp(.33 - .13 * k + tilt, .04, 1.15);
    const dist = Math.max(15.5, 9.6 * F / (2 * wide * (side ? .54 : .80)), 8.4 * F / (2 * (side ? .82 : H < 700 ? .31 : .335)));
    return { k, cy: Math.cos(yaw), sy: Math.sin(yaw), cp: Math.cos(pitch), sp: Math.sin(pitch), dist, F, fx: F / wide, ox: side ? .40 : 0, oy: side ? (H < 460 ? -.10 : -.02) : .50, mid: 2.35 * (1 - k), side };
  };
  const project = (x, y, z) => { y -= V.mid; const qx = x * V.cy + z * V.sy, qz = -x * V.sy + z * V.cy, yy = y * V.cp - qz * V.sp, d = V.dist - (y * V.sp + qz * V.cp); return [(V.fx * qx / d + V.ox + 1) / 2 * W, (1 - V.F * yy / d - V.oy) / 2 * H, d]; };
  const height = r => r.h[0] + (r.h[1] - r.h[0]) * V.k;
  /* which tower is under this point: a straight line from the eye, tested against each box */
  const under = (px, py) => {
    if (!V) return -1; const X = (px / W * 2 - 1 - V.ox) / V.fx, Y = (1 - py / H * 2 - V.oy) / V.F, back = (x, y, z) => { const qy = y * V.cp + z * V.sp, qz = -y * V.sp + z * V.cp; return [x * V.cy - qz * V.sy, qy, x * V.sy + qz * V.cy]; };
    const o = back(0, 0, V.dist), d = back(X, Y, -1); o[1] += V.mid; let best = -1, near = 1e9;
    rows.forEach((r, i) => { const h = height(r), lo = [r.x - HALF, Math.min(0, h), r.z - HALF], hi = [r.x + HALF, Math.max(.05, h), r.z + HALF]; let a = 0, b = 1e9; for (let j = 0; j < 3; j++) { const t1 = (lo[j] - o[j]) / d[j], t2 = (hi[j] - o[j]) / d[j]; a = Math.max(a, Math.min(t1, t2)); b = Math.min(b, Math.max(t1, t2)); } if (a <= b && a < near) { near = a; best = i; } });
    return best;
  };
  const drawTags = () => {
    const put = [], on = tags.filter(t => Math.abs(V.k - t.v) < .3 && clock >= 1); tags.forEach(t => { if (!on.includes(t)) t.el.style.opacity = 0; });
    on.forEach(t => {
      const h = height(t.r), p = project(t.r.x, h, t.r.z), w = t.el.offsetWidth, y = h < 0 ? p[1] + 16 : p[1] - 16, x = p[0] - w / 2, b = [x - 2, y - 12, x + w + 2, y + 12];
      const hit = put.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]) || b[0] < 6 || b[2] > W - 6 || b[1] < 66; t.el.style.opacity = hit || (chosen >= 0 && rows[chosen] !== t.r) ? 0 : 1 - Math.abs(V.k - t.v) / .3; if (!hit) put.push(b);
      t.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translateY(-50%)`;
    });
  };

  const show = i => {
    chosen = i; dirty = true; if (i < 0) { card.hidden = true; return; }
    const r = rows[i], p = pct(r), row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    card.innerHTML = `<button type="button" aria-label="Close ${esc(r.name)}">×</button><h3>${esc(r.name)}</h3><p>${esc(r.sector)}</p><dl>` + row("Price", `₹${nf(r.now)} <span class="${dir(p)}">${move(p)}</span>`) + row("Company value", `₹${nf(r.value / 1e5)} lakh Cr`) + (r.pe ? row("Price to earnings", nf(r.pe, 1) + "×") : "")
      + (r.hi > r.lo ? row("One-year range", `₹${nf(r.lo, 0)} to ₹${nf(r.hi, 0)}`) : "") + `</dl><a href="${APP}LINK" target="_blank" rel="noopener">Open ${esc(r.sym)} in Finterm</a>`.replace("LINK", link(r.sym));
    card.hidden = false;
  };
  const link = sym => "#" + encodeURIComponent(sym);
  card.addEventListener("click", e => { if (e.target.closest("button")) { show(-1); $("#city-pick").focus({ preventScroll: true }); } });

  const draw = () => {
    V = look(); const g = gl, calm = calmQ.matches, up = city.dataset.day; g.viewport(0, 0, cv.width, cv.height); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    const rise = calm ? 1 : clock, sel = chosen >= 0 ? chosen : hover, common = q => { g.useProgram(q.p); g.uniform4f(q.u.cam, V.cy, V.sy, V.cp, V.sp); g.uniform4f(q.u.view, V.dist, V.fx, V.ox, V.oy); g.uniform1f(q.u.F, V.F); g.uniform1f(q.u.mid, V.mid); };
    const towers = (flip, dim) => { common(box); g.bindVertexArray(vao); g.uniform1f(box.u.k, V.k); g.uniform1f(box.u.rise, rise); g.uniform1f(box.u.flip, flip); g.uniform1f(box.u.dim, dim); g.uniform1f(box.u.far, V.dist); g.uniform2f(box.u.pick, sel, 0); g.drawArrays(g.TRIANGLES, 0, count); };
    const ground = (y, solid) => { common(flat); g.bindVertexArray(gvao); g.uniform1f(flat.u.road, 1); g.uniform1f(flat.u.size, 9.5); g.uniform3f(flat.u.spot, 0, y, 0); g.uniform4f(flat.u.tone, 0, 0, 0, solid); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); };
    g.enable(g.DEPTH_TEST); g.disable(g.BLEND);
    if (V.k < .98) { towers(-1, .55 * (1 - V.k)); g.clear(g.DEPTH_BUFFER_BIT); }   /* the wet-street reflection */
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.depthMask(false); if (V.k < .5) ground(0, .70 * (1 - V.k));
    g.blendFunc(g.ONE, g.ONE); common(flat); g.bindVertexArray(gvao); g.uniform1f(flat.u.road, 0); g.uniform1f(flat.u.size, 1.25);
    rows.forEach((r, i) => { const p = pct(r), s = clamp(Math.abs(p) / 2.2, 0, 1), c = dir(p) === "up" ? [.05, .62, .40] : dir(p) === "down" ? [.80, .13, .13] : [.2, .28, .36]; g.uniform3f(flat.u.spot, r.x, .004, r.z); g.uniform4f(flat.u.tone, ...c, (.18 + .5 * s) * clamp(rise * 1.7 - r.at * .13, 0, 1) * (sel < 0 || sel === i ? 1 : .3)); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); });
    g.depthMask(true); g.disable(g.BLEND); towers(1, 1);
    if (V.k >= .5) { g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.depthMask(false); ground(0, .30 * V.k); g.depthMask(true); g.disable(g.BLEND); }
    drawTags();
  };
  const frame = now => {
    raf = 0; if (!seen || document.hidden) return; const gap = now - last, dt = Math.min(.05, gap / 1000 || .016), calm = calmQ.matches; last = now;
    if (calm) { if (clock < 1 || view !== goal) dirty = true; clock = 1; view = goal; }
    else {
      if (clock < 1.6) { clock += dt / 2.4; dirty = true; }
      if (view !== goal) { view = goal > view ? Math.min(goal, view + dt / 1.3) : Math.max(goal, view - dt / 1.3); dirty = true; }
      if (turning && !held && chosen < 0) { spin += dt * .07; dirty = true; }
      if (gap > 45 && gap < 400) { if (++slow === 45) { slow = 0; if (cap > 1) { cap = cap > 1.25 ? 1.25 : 1; size(); } else if (turning) stopBtn.click(); } } else if (slow > 0) slow -= .5;
    }
    if (dirty) { dirty = false; draw(); } raf = requestAnimationFrame(frame);
  };
  const go = () => { if (!raf && gl && rows.length) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  cv.addEventListener("pointerdown", e => { held = { x: e.clientX, y: e.clientY, d: drag, t: tilt, moved: false }; if (e.pointerType === "mouse") cv.setPointerCapture(e.pointerId); });
  cv.addEventListener("pointermove", e => {
    if (held) { const dx = e.clientX - held.x, dy = e.clientY - held.y; if (Math.hypot(dx, dy) > 6) held.moved = true; if (held.moved) { drag = held.d + dx * .006; if (e.pointerType === "mouse") tilt = clamp(held.t + dy * .003, -.28, .8); dirty = true; } }
    else if (e.pointerType === "mouse" && rows.length) { const b = cv.getBoundingClientRect(), h = under(e.clientX - b.left, e.clientY - b.top); if (h !== hover) { hover = h; dirty = true; cv.style.cursor = h < 0 ? "grab" : "pointer"; } }
  });
  const drop = e => { if (held && !held.moved && e.type === "pointerup" && rows.length) { const b = cv.getBoundingClientRect(); show(under(e.clientX - b.left, e.clientY - b.top)); } held = null; };
  cv.addEventListener("pointerup", drop); cv.addEventListener("pointercancel", drop); cv.addEventListener("pointerleave", () => { if (hover >= 0) { hover = -1; dirty = true; } });
  views.forEach(b => b.addEventListener("click", () => { goal = +b.dataset.view; views.forEach(x => x.setAttribute("aria-pressed", String(x === b))); $("#city-how").textContent = goal ? "Up means it rose, down means it fell." : "Taller means a bigger company."; dirty = true; }));
  $("#city-pick").addEventListener("click", () => { if (rows.length) { let i; do i = Math.floor(Math.random() * rows.length); while (i === chosen && rows.length > 1); show(i); } });
  stopBtn.addEventListener("click", () => { turning = !turning; stopBtn.textContent = turning ? "Stop turning" : "Keep turning"; });
  city.addEventListener("keydown", e => { if (e.key === "Escape" && !card.hidden) show(-1); });
  calmQ.addEventListener("change", () => { stopBtn.hidden = calmQ.matches; dirty = true; }); stopBtn.hidden = calmQ.matches;
  const still = () => { gl = null; city.classList.add("still"); overTop(); };
  cv.addEventListener("webglcontextlost", e => { e.preventDefault(); still(); });

  const use = d => { if (d.rows.length < 40) return; const open = chosen >= 0 ? rows[chosen].sym : null; rows = d.rows; plan(); tell(d); if (gl) { fill(); if (open) show(rows.findIndex(r => r.sym === open)); go(); } };
  gl = lowData ? null : cv.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power" });
  if (gl) try { setup(); } catch (e) { console.warn("skyline", e.message); still(); } else still();
  fetch("data/nifty.json").then(r => r.json()).then(d => {
    use(parse(d.date, d.index, d.rows)); if (gl) { size(); new ResizeObserver(size).observe(cv); new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) go(); }).observe(city); document.addEventListener("visibilitychange", go); city.classList.add("ready"); go(); }
    city.api = { get: () => ({ view, spin, drag, chosen, cap, seen, turning, clock, V }), rows: () => rows, project, height, under, show, use, parse, fromFeed };   /* for the checking scripts */
    /* tonight's file, once the page has settled; the saved figures stay if it can't be read */
    const later = window.requestIdleCallback || (f => setTimeout(f, 1200)); if (!lowData) later(() => fetch(FEED).then(r => r.ok ? r.json() : Promise.reject()).then(f => { const n = fromFeed(f); if (n.date > d.date) use(n); city.dataset.feed = n.date; }).catch(() => {}), { timeout: 2500 });
  }).catch(still);
})();
