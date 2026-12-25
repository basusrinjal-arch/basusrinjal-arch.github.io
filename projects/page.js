/* Shared by every page under /projects/: theme, menu, picture gallery, sharing and the visitor counter. */
{
  const $ = id => document.getElementById(id);
  const root = document.documentElement, M = window.motion || { charts() {}, progress() {}, swap: fn => fn() };

  const label = () => {
    const dark = root.dataset.theme === "dark";
    $("theme-label").textContent = dark ? "Light" : "Dark";
    $("theme-toggle").setAttribute("aria-label", `Switch to ${dark ? "light" : "dark"} theme`);
  };
  label();
  $("theme-toggle").addEventListener("click", () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    M.swap(() => { root.dataset.theme = next; label(); });
    try { localStorage.setItem("sb-theme", next); } catch (e) {}
  });

  const top = document.querySelector(".top"), mb = $("menu-btn");
  const setMenu = open => { top.classList.toggle("open", open); mb.setAttribute("aria-expanded", String(open)); };
  mb.addEventListener("click", () => setMenu(!top.classList.contains("open")));
  document.addEventListener("keydown", e => { if (e.key === "Escape" && top.classList.contains("open")) { setMenu(false); mb.focus(); } });
  document.addEventListener("click", e => { if (!top.contains(e.target)) setMenu(false); });

  M.charts(document.querySelector(".case-body"));
  M.progress(top);

  document.querySelectorAll(".gal").forEach(gal => {
    const box = gal.closest(".blk"), n = gal.children.length;
    const at = () => Math.round(gal.scrollLeft / gal.clientWidth);
    const move = d => gal.scrollTo({ left: Math.max(0, Math.min(n - 1, at() + d)) * gal.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    box.querySelectorAll("button[data-gal]").forEach(b => b.addEventListener("click", () => move(+b.dataset.gal)));
    gal.addEventListener("keydown", e => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); move(e.key === "ArrowRight" ? 1 : -1); } });
    gal.addEventListener("scroll", () => { box.querySelector(".gal-n").textContent = `${at() + 1} / ${n}`; }, { passive: true });
  });

  document.querySelectorAll("button[data-share]").forEach(b => b.addEventListener("click", async () => {
    const url = b.dataset.share;
    if (navigator.share && matchMedia("(pointer: coarse)").matches) { navigator.share({ title: b.dataset.title, url }).catch(() => {}); return; }
    try {
      await navigator.clipboard.writeText(url);
      b.textContent = "Link copied";
      setTimeout(() => { b.textContent = "Share this case study"; }, 2500);
    } catch (e) { prompt("Copy this link:", url); }
  }));
}
