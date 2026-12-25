/* Runs inside the home page (see build-pages.ps1). Returns the full HTML of one project's page. */
window.buildPage = async (id, ogVersion) => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const site = "https://basusrinjal-arch.github.io";
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const p = DATA.projects.find(x => x.id === id), url = `${site}/projects/${p.page.slug}/`;
  location.hash = `case-${id}`; await wait(250);

  const live = document.getElementById("case-body"), box = live.cloneNode(true);
  /* Line charts are drawn to fit, so keep two: one for wide screens and one for phones. */
  const svgs = [...live.querySelectorAll("svg.lc")];
  for (const [i, svg] of svgs.entries()) {
    const at = async w => { svg.style.width = w + "px"; await wait(300); const c = svg.cloneNode(true); c.removeAttribute("id"); c.removeAttribute("style"); return c; };
    const wide = await at(960), narrow = await at(320); svg.style.width = "";
    wide.classList.add("wide"); narrow.classList.add("narrow");
    box.querySelectorAll("svg.lc")[i].replaceWith(wide, narrow);
  }
  const swap = (el, tag) => { const n = document.createElement(tag); for (const a of el.attributes) if (a.name !== "id") n.setAttribute(a.name, a.value); n.innerHTML = el.innerHTML; el.replaceWith(n); return n; };
  box.querySelectorAll(".blk h3").forEach(h => swap(h, "h2"));
  const h1 = swap(box.querySelector("#case-title"), "h1");
  h1.insertAdjacentHTML("afterend", `<p class="lead">${esc(p.text)}</p>`);
  box.querySelectorAll('[src^="images/"]').forEach(e => e.setAttribute("src", "/" + e.getAttribute("src")));
  box.querySelectorAll('[poster^="images/"]').forEach(e => e.setAttribute("poster", "/" + e.getAttribute("poster")));
  box.querySelectorAll('a[href^="images/"]').forEach(e => e.setAttribute("href", "/" + e.getAttribute("href")));

  const top = document.querySelector("header.top").cloneNode(true), end = document.querySelector(".closing").cloneNode(true);
  top.classList.remove("open"); top.querySelector(".brand").setAttribute("href", "/");
  top.querySelectorAll("nav a").forEach(a => { const h = a.getAttribute("href"); a.setAttribute("href", h === "#contact" ? h : "/" + h); });
  end.querySelector("#foot-updated").remove();
  const ld = { "@context": "https://schema.org", "@type": "Article", headline: p.page.title, description: p.page.desc, url, mainEntityOfPage: url,
    image: `${url}og-${ogVersion}.png`, author: { "@type": "Person", name: DATA.name, url: site + "/", sameAs: [DATA.links.linkedin, DATA.links.github] } };
  const others = DATA.projects.filter(x => x.id !== id).map(x => `<a href="/projects/${x.page.slug}/"><b>${esc(x.title)}</b><span>${esc(DATA.cases[x.id].finding)}</span></a>`).join("\n      ");
  const fonts = [...document.querySelectorAll('link[href*="fonts.g"]')].map(l => l.outerHTML).join("\n");
  const gc = /^[a-z0-9-]+$/.test(DATA.goatcounter || "") ? `<script async src="https://gc.zgo.at/count.js" data-goatcounter="https://${DATA.goatcounter}.goatcounter.com/count"></script>\n` : "";

  return `<!DOCTYPE html>
<!-- Built by tools/build-pages.ps1 from index.html. Edit index.html, not this file. -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.page.title)} | ${esc(DATA.name)}</title>
<meta name="description" content="${esc(p.page.desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(p.page.title)}">
<meta property="og:description" content="${esc(p.page.desc)}">
<meta property="og:image" content="${url}og-${ogVersion}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(DATA.cases[id].finding)}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
${document.querySelector('link[rel="icon"]').outerHTML}
${fonts}
<script>try { if (localStorage.getItem("sb-theme") === "dark") document.documentElement.dataset.theme = "dark"; } catch (e) {}</script>
<link rel="stylesheet" href="/projects/style.css">
</head>
<body>
${top.outerHTML}
<main class="wrap page">
  <a class="back" href="/#projects">← All projects</a>
  <article class="case-body">${box.innerHTML}</article>
  <nav class="more-cases" aria-label="More case studies">
    <h2 class="sub">More case studies</h2>
      ${others}
  </nav>
</main>
${end.outerHTML}
<script src="/motion.js"></script>
<script src="/projects/page.js"></script>
${gc}</body>
</html>
`;
};

/* Turns the page into the 1200 x 630 link picture for one project. */
window.showOg = async id => {
  location.hash = ""; await new Promise(r => setTimeout(r, 150));
  const p = DATA.projects.find(x => x.id === id), card = document.getElementById(`open-${id}`).closest(".proj");
  let fig = card.querySelector(".fig");
  if (fig) fig.querySelectorAll(".clip, .clip-btn").forEach(e => e.remove());
  else { fig = document.createElement("div"); fig.className = "fig img"; const m = new Image(); m.src = p.fig.img; m.alt = p.fig.alt; m.width = p.fig.w; m.height = p.fig.h; fig.appendChild(m); }
  fig.classList.remove("has-clip");
  const o = document.createElement("div"); o.id = "og";
  o.innerHTML = `<style>
    #og{position:fixed;inset:0;z-index:99;background:#fff;display:grid;grid-template-columns:500px 1fr;gap:44px;padding:48px;align-items:center}
    #og .who{display:flex;align-items:center;gap:16px;font-size:24px;font-weight:600}#og .who img{width:72px;height:72px;border-radius:50%}
    #og .who small{display:block;font-size:19px;font-weight:400;color:var(--mute)}
    #og h1{font-size:41px;line-height:1.14;font-weight:700;letter-spacing:-.01em;margin-top:30px}
    #og .in{zoom:1.5;border:1px solid var(--line);border-radius:10px;overflow:hidden}
    #og .fig{height:334px!important;min-height:0;border:0!important}#og .fig.img{height:auto!important}</style>
    <div><div class="who"><img src="images/profile.jpg" alt=""><span></span></div><h1></h1></div><div class="in"></div>`;
  o.querySelector(".who span").innerHTML = `Srinjal Basu<small></small>`; o.querySelector("small").textContent = p.short;
  o.querySelector("h1").textContent = DATA.cases[id].finding;
  o.querySelector(".in").appendChild(fig); document.body.appendChild(o); document.body.style.overflow = "hidden";
  const img = fig.querySelector("img"); if (img) { img.loading = "eager"; await img.decode().catch(() => {}); }
  await new Promise(r => setTimeout(r, 500)); return true;
};
