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

  const others = DATA.projects.filter(x => x.id !== id).map(x => `<a href="/projects/${x.page.slug}/"><b>${esc(x.title)}</b><span>${esc(DATA.cases[x.id].finding)}</span></a>`).join("\n      ");
  return pageShell({ title: p.page.title, desc: p.page.desc, url, img: `${url}og-${ogVersion}.png`, alt: DATA.cases[id].finding, back: ["/#projects", "All projects"],
    body: `<article class="case-body">${box.innerHTML}</article>
  <nav class="more-cases" aria-label="More case studies">
    <h2 class="sub">More case studies</h2>
      ${others}
  </nav>` });
};

/* The head, menu and closing section every page shares. */
window.pageShell = ({ title, desc, url, img, alt, back, body }) => {
  const site = "https://basusrinjal-arch.github.io";
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const top = document.querySelector("header.top").cloneNode(true), end = document.querySelector(".closing").cloneNode(true); top.classList.remove("over"); // that look is only for the menu on top of the city
  top.classList.remove("open"); top.querySelector(".brand").setAttribute("href", "/");
  top.querySelectorAll("nav a").forEach(a => { const h = a.getAttribute("href"); a.setAttribute("href", h === "#contact" ? h : "/" + h); });
  end.querySelector("#foot-updated").remove();
  const ld = { "@context": "https://schema.org", "@type": "Article", headline: title, description: desc, url, mainEntityOfPage: url,
    image: img, author: { "@type": "Person", name: DATA.name, url: site + "/", sameAs: [DATA.links.linkedin, DATA.links.github] } };
  const fonts = [...document.querySelectorAll('link[href*="fonts.g"]')].map(l => l.outerHTML).join("\n");
  const gc = /^[a-z0-9-]+$/.test(DATA.goatcounter || "") ? `<script async src="https://gc.zgo.at/count.js" data-goatcounter="https://${DATA.goatcounter}.goatcounter.com/count"></script>\n` : "";

  return `<!DOCTYPE html>
<!-- Built by tools/build-pages.ps1 from index.html. Edit index.html, not this file. -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | ${esc(DATA.name)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(alt)}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
${document.querySelector('link[rel="icon"]').outerHTML}
${fonts}
<script>try { if (localStorage.getItem("sb-theme") === "dark") document.documentElement.dataset.theme = "dark"; } catch (e) {}</script>
<link rel="stylesheet" href="/projects/style.css">
</head>
<body>
<a class="skip" href="#top">Skip to the content</a>
${top.outerHTML}
<main class="wrap page" id="top" tabindex="-1">
  <a class="back" href="${back[0]}">← ${esc(back[1])}</a>
  ${body}
</main>
${end.outerHTML}
<script src="/motion.js"></script>
<script src="/projects/page.js"></script>
${gc}</body>
</html>
`;
};

/* The page about the three 3D views. */
window.build3d = () => {
  const view = (href, src, h, name, text) => `<a class="view" href="${href}"><img src="/images/${src}" alt="" loading="lazy" width="1600" height="${h}"><b>${name}</b><span>${text}</span></a>`;
  const row = (a, b, c) => `<tr><td>${a}</td><td>${b}</td><td>${c}</td></tr>`, li = a => a.map(x => `<li>${x}</li>`).join("");
  return pageShell({ title: "How the 3D Views on This Site Work", url: "https://basusrinjal-arch.github.io/projects/3d-views/", img: "https://basusrinjal-arch.github.io/og-v6.png",
    desc: "How the NIFTY 50 city, the 2,653 NSE stocks and the 14,400 practice loans turn numbers into 3D shapes, and how they stay accurate and quick.",
    alt: "The NIFTY 50 as a 3D city, where a taller tower is a bigger company", back: ["/", "Home"], body: `<article class="case-body">
    <h1>How the 3D views on this site work</h1>
    <p class="lead">Every tower and dot stands for one company, one loan or one possible result. A table shows the same numbers, but you can see a pattern in a shape much sooner.</p>
    <div class="views">
      ${view("/#city", "skyline-still.jpg", 1000, "NIFTY 50 as a city", "50 towers, one for each company")}
      ${view("/#terminal", "terminal-still.jpg", 1065, "Every stock in Finterm", "One dot for each NSE stock")}
      ${view("/#book", "loans-still.jpg", 1000, "My credit model", "14,400 practice loans")}
    </div>
    <div class="blocks">
      <section class="blk wide"><h2>What each shape means</h2><div class="tbl tbl-x" tabindex="0" role="region" aria-label="What each shape means"><table class="words"><thead><tr><th scope="col">View</th><th scope="col">What you see</th><th scope="col">What it means</th></tr></thead><tbody>
        ${row("City", "Height of a tower", "The company’s market value")}
        ${row("City", "Green or red", "Whether the share rose or fell that day")}
        ${row("City", "Lit windows", "More are lit when the price is nearer its one-year high")}
        ${row("City", "Neighbouring towers", "Companies in the same industry stand together")}
        ${row("Stocks", "Size of a dot", "The company’s market value, scaled so small companies can still be seen")}
        ${row("Stocks", "Columns in “The day”", "Each column covers half a percentage point of rise or fall")}
        ${row("Loans", "Distance from the middle", "Nearer the middle is riskier")}
        ${row("Loans", "Height of a dot", "The size of the reserve that loan needs")}
      </tbody></table></div></section>
      <section class="blk"><h2>How they stay accurate</h2><ol class="steps">${li([
        "The market shapes and the figures written beside them are counted from the same file, so they always match.",
        "Finterm collects NSE’s closing prices after each trading day, and each market view shows the date it is using.",
        "If the newest file can’t load, a saved copy appears with its own, older date.",
        "The loans are made-up practice data. The counts were checked against the Excel model behind them."])}</ol></section>
      <section class="blk"><h2>How they stay quick</h2><ol class="steps">${li([
        "They are drawn with WebGL, the browser’s own 3D drawing tool, without a 3D library. The three scripts add up to 63 KB.",
        "The loan book is packed from Excel into one 175 KB file. The stocks and loans load only as you scroll near them.",
        "Each view stops drawing when it is off the screen, and draws less detail if a phone is struggling.",
        "If your device asks for less movement they stay still. Without 3D support you see a picture instead."])}</ol></section>
      <section class="blk wide"><h2>Read the code</h2><p class="files">${[["skyline.js", "the city"], ["terminal.js", "the stocks and the option"], ["loans.js", "the loans"]].map(([f, w]) => `<a href="https://github.com/basusrinjal-arch/basusrinjal-arch.github.io/blob/main/${f}" target="_blank" rel="noopener">${f}</a> draws ${w}.`).join("<br>")}</p></section>
    </div></article>` });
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
