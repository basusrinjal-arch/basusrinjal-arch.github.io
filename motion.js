/* Movement on the dashboard and the case study pages.
   Everything is drawn in its finished state first and only then animated, so the page still reads
   without this file. Nothing moves for people who ask their device for less motion. */
window.motion = (() => {
  const root = document.documentElement;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const still = () => calm.matches || !Element.prototype.animate || !window.IntersectionObserver;
  const EASE = "cubic-bezier(.2,.7,.2,1)";

  /* ---- play once, when it comes into view ---- */
  const waiting = new Map();
  const seen = es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const play = waiting.get(e.target); waiting.delete(e.target);
    charts_.unobserve(e.target); blocks_.unobserve(e.target);
    if (play) play();
  });
  const make = o => window.IntersectionObserver ? new IntersectionObserver(seen, o) : { observe() {}, unobserve() {} };
  const charts_ = make({ threshold: .3 }), blocks_ = make({ rootMargin: "0px 0px -6% 0px" });
  const onView = (el, io, play) => { waiting.set(el, play); io.observe(el); };
  /* Printing shows everything, played or not. */
  addEventListener("beforeprint", () => { waiting.forEach(play => play()); waiting.clear(); document.getAnimations().forEach(a => { try { a.finish(); } catch (e) {} }); });
  const held = (el, frames, opt) => { const a = el.animate(frames, { easing: EASE, fill: "backwards", ...opt }); a.pause(); return a; };

  /* ---- charts ---- */
  const GROW = [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], RISE = [{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }];
  const WIPE = [{ clipPath: "inset(-10px 100% -10px 0)" }, { clipPath: "inset(-10px 0% -10px 0)" }];
  const STEP = 330;
  const walks = new WeakMap();
  /* The reserve walk: one bar after another, with a line of text that says what each one did. */
  const playWalk = hb => {
    const rows = [...hb.querySelectorAll(".hb-row")], now = hb.parentElement.querySelector(".walk-now"), end = now && now.dataset.end;
    (walks.get(hb) || []).forEach(clearTimeout);
    walks.set(hb, rows.map((r, i) => setTimeout(() => {
      rows.forEach(x => x.classList.toggle("now", x === r));
      if (now) now.textContent = r.dataset.say;
    }, i * STEP)).concat(setTimeout(() => { rows.forEach(x => x.classList.remove("now")); if (now) now.textContent = end; }, rows.length * STEP + 500)));
  };
  const walkBars = hb => [...hb.querySelectorAll(".hb-t i")].map((b, i) => held(b, GROW, { duration: STEP, delay: i * STEP }));
  const charts = box => {
    if (still()) return;
    box.querySelectorAll(".hb").forEach(hb => {
      const wf = hb.classList.contains("wf");
      const bars = wf ? walkBars(hb) : [...hb.querySelectorAll(".hb-t i")].map((b, i) => held(b, GROW, { duration: 700, delay: i * 70 }));
      onView(hb, charts_, () => { bars.forEach(a => a.play()); if (wf) playWalk(hb); });
    });
    box.querySelectorAll(".flow").forEach(f => {
      const a = [...f.children].map((li, i) => held(li, [{ opacity: 0, transform: "translateX(-10px)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: i * 190 }));
      onView(f, charts_, () => a.forEach(x => x.play()));
    });
    box.querySelectorAll("svg").forEach(svg => {
      const plot = svg.querySelector(".plot"), steps = [...svg.querySelectorAll("rect.step")];
      const a = plot ? [held(plot, WIPE, { duration: 1100, easing: "ease-in-out" })] : steps.map((r, i) => held(r, RISE, { duration: 260, delay: i * 130 }));
      if (a.length) onView(svg, charts_, () => a.forEach(x => x.play()));
    });
  };
  document.addEventListener("click", e => {
    const b = e.target.closest("button[data-replay]"); if (!b) return;
    const hb = b.closest(".blk").querySelector(".hb.wf");
    if (still()) return;
    hb.querySelectorAll(".hb-t i").forEach(i => i.getAnimations().forEach(a => a.cancel()));
    hb.querySelectorAll("button[data-why]").forEach(x => x.setAttribute("aria-pressed", "false"));
    walkBars(hb).forEach(a => a.play()); playWalk(hb);
  });

  /* ---- a driver someone picks: stop the walk, mark the row and say why it moved ---- */
  document.addEventListener("click", e => {
    const b = e.target.closest("button[data-why]"); if (!b) return;
    const hb = b.closest(".hb"), row = b.closest(".hb-row"), blk = b.closest(".blk"), now = blk.querySelector(".walk-now"), why = blk.querySelector(".why");
    (walks.get(hb) || []).forEach(clearTimeout);
    hb.querySelectorAll(".hb-t i").forEach(i => i.getAnimations().forEach(a => a.finish()));
    hb.querySelectorAll(".hb-row").forEach(r => r.classList.toggle("now", r === row));
    hb.querySelectorAll("button[data-why]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    now.textContent = row.dataset.say;
    why.textContent = b.dataset.why; const t = document.createElement("b"); t.textContent = b.textContent; why.prepend(t);
  });

  /* ---- the tour: numbered points on a picture, by tap or one after another ---- */
  document.addEventListener("click", e => {
    const b = e.target.closest(".spot, button[data-tour]"); if (!b) return;
    const fig = b.closest("figure"), all = [...fig.querySelectorAll(".spot")], next = fig.querySelector("button[data-tour]"), tip = fig.querySelector(".tip");
    const s = b.classList.contains("spot") ? b : all[(all.findIndex(x => x.getAttribute("aria-pressed") === "true") + 1) % all.length], i = all.indexOf(s);
    all.forEach(x => x.setAttribute("aria-pressed", String(x === s)));
    tip.textContent = s.dataset.d; const t = document.createElement("b"); t.textContent = `${i + 1}. ${s.dataset.t}`; tip.prepend(t);
    next.textContent = i === all.length - 1 ? "Start again" : `Next point (${i + 1}/${all.length})`;
  });

  /* ---- numbers that count up; the written number is always what is left on the page ---- */
  const count = el => {
    const text = el.textContent, m = text.match(/^([^\d]*)([\d,]*\d(?:\.\d+)?)(.*)$/);
    if (still() || !m) return;
    const to = parseFloat(m[2].replace(/,/g, "")), dp = (m[2].split(".")[1] || "").length;
    const say = v => m[1] + v.toLocaleString("en-IN", { minimumFractionDigits: dp, maximumFractionDigits: dp }) + m[3];
    onView(el, charts_, () => {
      let t0 = 0; const T = 900;
      setTimeout(() => { el.textContent = text; t0 = -1; }, T + 150);
      const tick = t => {
        if (t0 < 0) return; t0 = t0 || t;
        const k = Math.min(1, (t - t0) / T);
        el.textContent = k < 1 ? say(to * (1 - (1 - k) ** 3)) : text;
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  };

  /* ---- sections below the first screen slide up a little ---- */
  const reveal = els => {
    if (still()) return;
    [...els].filter(el => el.getBoundingClientRect().top > innerHeight).forEach(el => {
      const a = held(el, [{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }], { duration: 420 });
      onView(el, blocks_, () => a.play());
    });
  };

  /* ---- changes the browser blends from before to after: theme, filters, opening a card ---- */
  let live = 0;
  const swap = (fn, cls, done) => {
    if (still() || !document.startViewTransition || document.hidden) { fn(); if (done) done(); return; }
    if (cls) root.classList.add(cls);
    const id = ++live, t = document.startViewTransition(fn);
    t.ready.catch(() => {});
    t.finished.catch(() => {}).then(() => { if (id === live && cls) root.classList.remove(cls); if (done) done(); });
  };
  /* The card grows into the case study, or the case study shrinks back into the card. */
  const grow = (from, to, fn) => {
    const name = (el, v) => { el.style.viewTransitionName = v; };
    name(from, "case-card");
    swap(() => { name(from, ""); fn(); name(to, "case-card"); }, "", () => { name(from, ""); name(to, ""); });
  };

  /* ---- reading progress ---- */
  const progress = (holder, scroller) => {
    const bar = document.createElement("i"); bar.className = "read"; bar.setAttribute("aria-hidden", "true"); holder.appendChild(bar);
    const el = scroller || document.scrollingElement;
    const set = () => { const room = el.scrollHeight - el.clientHeight; bar.style.transform = `scaleX(${room > 0 ? Math.min(1, el.scrollTop / room) : 0})`; };
    (scroller || window).addEventListener("scroll", set, { passive: true }); addEventListener("resize", set); set();
  };

  /* ---- the experience line fills as the page moves past it ---- */
  const trail = box => {
    const line = document.createElement("i"); line.className = "trail"; line.setAttribute("aria-hidden", "true"); box.appendChild(line);
    if (still()) return;
    const set = () => { const r = box.getBoundingClientRect(); line.style.transform = `scaleY(${Math.max(0, Math.min(1, (innerHeight * .62 - r.top) / r.height))})`; };
    addEventListener("scroll", set, { passive: true }); addEventListener("resize", set); set();
  };

  /* ---- the two-loan model: same formula as the workbook, UL = sqrt(UL1^2 + UL2^2 + 2 x rho x UL1 x UL2) ---- */
  const rupees = v => "₹" + Math.round(v).toLocaleString("en-IN");
  const twoLoans = (loans, rho) => {
    const u = loans.map(l => Math.sqrt(l.pd * (1 - l.pd)) * l.lgd * l.ead), at = r => Math.sqrt(u[0] ** 2 + u[1] ** 2 + 2 * r * u[0] * u[1]);
    return { el: loans.reduce((s, l) => s + l.pd * l.lgd * l.ead, 0), ul: at(rho), base: at(0) };
  };
  const tryText = (m, rho) => rho === 0
    ? `The loans default independently. Losses typically swing by ${rupees(m.ul)} around the average.`
    : `Losses swing ${rupees(m.ul - m.base)} (${Math.round((m.ul / m.base - 1) * 100)}%) more than if the loans were unrelated. The average loss does not change.`;
  document.addEventListener("input", e => {
    const r = e.target.closest(".try input"); if (!r) return;
    const box = r.closest(".try"), rho = +r.value, max = +box.dataset.max, m = twoLoans(JSON.parse(box.dataset.loans), rho);
    box.querySelector(".try-r").textContent = rho.toFixed(2);
    box.querySelector(".try-ul").textContent = rupees(m.ul);
    box.querySelector(".try-bar").style.width = (m.ul / max * 100).toFixed(2) + "%";
    box.querySelector(".try-say").textContent = tryText(m, rho);
    r.style.setProperty("--p", rho / +r.max * 100 + "%");
    r.setAttribute("aria-valuetext", rho.toFixed(2) + ", unexpected loss " + rupees(m.ul));
  });

  return { charts, count, reveal, swap, grow, progress, trail, twoLoans, tryText, rupees };
})();
