#!/usr/bin/env node
/*
 * Static site generator for skywa1ker404.github.io
 *
 *   node scripts/build.mjs
 *
 * Reads data/projects.json and writes every HTML page, sitemap.xml and
 * manifest.webmanifest into the repository root, where GitHub Pages serves
 * them. No dependencies. Edit copy and layout here (or in data/projects.json),
 * not in the generated HTML.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://skywa1ker404.github.io";
const NAME = "Skywa1ker404's Studio";
const GITHUB = "https://github.com/skywa1ker404";
const CHAI = "https://www.buymeachai.in/skywa1ker404";
// Fixed (not the build date) so rebuilds are deterministic; script.js shows the current year.
const YEAR = 2026;
const PRIVACY_UPDATED = "October 21, 2026";

const projects = JSON.parse(readFileSync(join(ROOT, "data/projects.json"), "utf8"));

/* ------------------------------------------------------------------ helpers */

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const repoName = (repo = "") =>
  String(repo).trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\/+$/, "").replace(/\.git$/i, "");

const write = (path, content) => {
  const full = join(ROOT, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content);
  console.log("wrote", path);
};

/* -------------------------------------------------------------------- icons */

const svg = (inner, cls = "icon") =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${inner}</svg>`;

const I = {
  home: svg('<path d="M3.5 10.8 12 4l8.5 6.8"/><path d="M5.5 9.5V20h13V9.5"/>'),
  apps: svg('<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/>'),
  info: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>'),
  heart: svg('<path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20Z"/>'),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>', "icon icon-sun"),
  moon: svg('<path d="M20 14.2A8 8 0 0 1 9.8 4 8 8 0 1 0 20 14.2Z"/>', "icon icon-moon"),
  ext: svg('<path d="M8 16 16 8M9 8h7v7"/>', "icon icon-ext"),
  download: svg('<path d="M12 4v11m0 0-4.2-4.2M12 15l4.2-4.2M5 20h14"/>'),
  star: svg('<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.2 5.9-.8L12 3.5Z"/>'),
  cup: svg('<path d="M5.5 8.5h11v6a4.5 4.5 0 0 1-4.5 4.5h-2a4.5 4.5 0 0 1-4.5-4.5v-6Z"/><path d="M16.5 10H18a2.2 2.2 0 0 1 0 4.4h-1.5M9 4.5v1.8M12.5 3.5v2.8"/>'),
  code: svg('<path d="m8.5 8-4 4 4 4M15.5 8l4 4-4 4"/>'),
};

const mark = `<svg class="mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path d="M4 22.5h24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M9.5 22.5a6.5 6.5 0 0 1 13 0Z" fill="currentColor"/></svg>`;

/* ------------------------------------------------------------- hero artwork */

/** Layered contour ridges. Back to front; each ridge is filled with the page
 *  background so the sun (drawn first) rises from behind them. */
function contours() {
  const W = 1440, H = 440, N = 9;
  let out = "";
  for (let i = 0; i < N; i++) {
    const base = 128 + i * 32;
    const a1 = 20 + i * 2.6, a2 = 7 + i * 0.9;
    const f1 = 210 + i * 14, f2 = 79 + i * 6;
    let line = "";
    for (let x = 0; x <= W; x += 16) {
      const y = base + a1 * Math.sin(x / f1 + i * 1.37) + a2 * Math.sin(x / f2 + i * 2.11);
      line += `${x === 0 ? "M" : "L"}${x} ${y.toFixed(1)}`;
    }
    const o = (0.16 + i * 0.075).toFixed(2);
    // Fill and stroke are separate paths so the closing edges are never stroked.
    out += `<path d="${line}L${W} ${H}L0 ${H}Z" fill="var(--bg)"/>`;
    out += `<path d="${line}" fill="none" stroke="var(--text)" stroke-opacity="${o}" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`;
  }
  return `<svg class="hero-art" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
    <circle class="sun" cx="1010" cy="92" r="64" fill="var(--text)"/>
    ${out}
  </svg>`;
}

/* --------------------------------------------------------------- page shell */

const NAV = [
  { href: "/apps/", label: "Apps", icon: I.apps, match: (p) => p.startsWith("/apps") },
  { href: "/about/", label: "About", icon: I.info, match: (p) => p === "/about/" },
  { href: "/support/", label: "Support", icon: I.heart, match: (p) => p === "/support/" },
];

const THEME_BOOT = `(function(){document.documentElement.classList.add("js");try{var t=localStorage.getItem("site-theme");if(t==="dark"||t==="light")document.documentElement.dataset.theme=t}catch(e){}})()`;

function shell({ path, title, description, body, jsonld, noindex = false, ogType = "website", ogImage = "/assets/og.png" }) {
  const url = SITE + path;
  const fullTitle = path === "/" ? title : `${title} — ${NAME}`;
  const nav = (withIcons) =>
    NAV.map((n) => {
      const cur = n.match(path) ? ' aria-current="page"' : "";
      return `<a href="${n.href}"${cur}>${withIcons ? n.icon : ""}<span>${n.label}</span></a>`;
    }).join("");
  const homeCur = path === "/" ? ' aria-current="page"' : "";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(fullTitle)}</title>
  <meta name="description" content="${esc(description)}">
  ${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">`}
  <meta name="color-scheme" content="dark light">
  <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0F1B13">
  <meta name="theme-color" media="(prefers-color-scheme: light)" content="#E8EDE3">
  <meta property="og:site_name" content="${esc(NAME)}">
  <meta property="og:type" content="${ogType}">
  <meta property="og:title" content="${esc(fullTitle)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${SITE}${ogImage}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${esc(NAME)}: Android apps, built in the open.">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(fullTitle)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${SITE}${ogImage}">
  <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
  <link rel="manifest" href="/manifest.webmanifest">
  <link rel="preload" href="/assets/fonts/bricolage-grotesque-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/assets/fonts/atkinson-hyperlegible-next-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/styles.css">
  <script>${THEME_BOOT}</script>
  <script src="/script.js" defer></script>${jsonld ? `\n  <script type="application/ld+json">${JSON.stringify(jsonld)}</script>` : ""}
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header">
    <div class="wrap header-inner">
      <a class="brand" href="/"${homeCur} aria-label="${esc(NAME)}, home">${mark}<span class="brand-name">Skywa1ker404<span class="brand-sub">'s Studio</span></span></a>
      <nav class="top-nav" aria-label="Main">${nav(false)}</nav>
      <button class="theme-toggle" type="button" data-theme-toggle aria-label="Switch theme">${I.sun}${I.moon}</button>
    </div>
  </header>

  <main id="main">
${body}
  </main>

  <footer class="site-footer">
    <div class="wrap footer-inner">
      <a class="brand" href="/">${mark}<span class="brand-name">${esc(NAME)}</span></a>
      <nav class="footer-nav" aria-label="Footer">
        <a href="/apps/">Apps</a>
        <a href="/about/">About</a>
        <a href="/support/">Support</a>
        <a href="/privacy/">Privacy</a>
        <a href="${GITHUB}" target="_blank" rel="noopener noreferrer">GitHub${I.ext}<span class="sr-only"> (opens in a new tab)</span></a>
      </nav>
      <p class="footer-note">© <span data-year>${YEAR}</span> Skywa1ker404</p>
    </div>
  </footer>

  <nav class="tab-bar" aria-label="Main">
    <a href="/"${homeCur}>${I.home}<span>Home</span></a>
    ${nav(true)}
  </nav>
</body>
</html>
`;
}

const ext = (href, label) =>
  `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${label}${I.ext}<span class="sr-only"> (opens in a new tab)</span></a>`;

const extBtn = (href, label, cls = "btn btn-secondary", icon = "") =>
  `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${icon}<span>${label}</span>${I.ext}<span class="sr-only"> (opens in a new tab)</span></a>`;

const isReleased = (p) => !/develop|planned|soon|alpha|beta/i.test(p.status || "");
const statusPill = (p) =>
  `<span class="status" data-released="${isReleased(p)}">${esc(p.status || "In development")}</span>`;

const iconSrc = (p) => esc("/" + String(p.icon || "assets/project-icon.svg").replace(/^\/+/, ""));

/* --------------------------------------------------------- shared fragments */

function installSteps(p) {
  const repo = repoName(p?.repo);
  const repoURL = `https://github.com/${repo}`;
  return `<ol class="steps">
    <li>
      <h3>Download the APK</h3>
      <p>Open the project's Releases page on GitHub and download the APK for your phone. ${p?.apkNote ? esc(p.apkNote) : "If you're not sure which one, pick the file named <em>universal</em>. Most recent phones use <code>arm64-v8a</code>."}</p>
    </li>
    <li>
      <h3>Allow the install</h3>
      <p>Open the file. Android asks once whether your browser or file manager may install apps. You can switch that off again afterwards.</p>
    </li>
    <li>
      <h3>Get updates (optional)</h3>
      <p>Add the repository to <a href="https://github.com/ImranR98/Obtainium" target="_blank" rel="noopener noreferrer">Obtainium</a> and it will tell you when a new release is published${p ? `. <a href="obtainium://add?url=${encodeURIComponent(repoURL)}">Add ${esc(p.name)} to Obtainium</a> if it's installed.` : "."}</p>
    </li>
  </ol>`;
}

/* Phone showcase: every screen is a real <figure> in the page, so without JavaScript they sit in a scrolling row.
   script.js turns them into one phone that changes screen, with chips, a caption, swipe, arrow keys and a pause button. */
function showcaseSection(p, { id, heading, intro = "" }) {
  const items = Array.isArray(p.showcase) ? p.showcase : [];
  if (!items.length) return "";
  const phones = items
    .map(
      (it, i) => `<figure class="phone" data-label="${esc(it.label)}" data-text="${esc(it.text)}"><img src="/${esc(it.image)}" alt="${esc(it.alt)}" width="440" height="850" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"><figcaption><strong>${esc(it.label)}</strong> ${esc(it.text)}</figcaption></figure>`
    )
    .join("");
  return `<section class="section section-tight showcase-section" aria-labelledby="${id}">
      <div class="wrap">
        <h2 id="${id}">${esc(heading)}</h2>
        <p class="muted shots-note">${intro || "Illustrations with invented subjects and notes, not screenshots."}</p>
        <div class="showcase" data-showcase aria-label="Screens of ${esc(p.name)}">
          <div class="showcase-stage"><div class="phones">${phones}</div></div>
          <div class="showcase-side">
            <div class="showcase-chips" role="tablist" aria-label="Choose a screen" data-chips></div>
            <div class="showcase-caption" aria-live="polite"><strong data-cap-title></strong><p data-cap-text></p></div>
            <div class="showcase-controls"><button class="btn btn-secondary" type="button" data-showcase-toggle aria-pressed="false"><span>Pause</span></button><span class="showcase-bar" aria-hidden="true"><i data-bar></i></span></div>
          </div>
        </div>
      </div>
    </section>`;
}

/* A small calculator that uses the same sums the app shows for a subject. Nothing is stored or sent. */
function mathsSection() {
  return `<section class="section" aria-labelledby="maths">
      <div class="wrap split">
        <div class="split-head">
          <h2 id="maths">Try the maths</h2>
          <p class="muted">The same sums the app does for every subject. Move the sliders; nothing here is saved or sent anywhere.</p>
        </div>
        <form class="calc" data-calc autocomplete="off">
          <div class="calc-grid">
            <label>Lectures held so far<input type="number" inputmode="numeric" min="1" max="500" value="40" data-in="held"></label>
            <label>Lectures you attended<input type="number" inputmode="numeric" min="0" max="500" value="32" data-in="attended"></label>
            <label class="calc-range">Your goal <output data-out="goal">75%</output><input type="range" min="50" max="95" step="1" value="75" data-in="goal"></label>
            <label class="calc-range">If you skip the next <output data-out="skip">3 lectures</output><input type="range" min="0" max="15" step="1" value="3" data-in="skip"></label>
          </div>
          <div class="calc-result" aria-live="polite">
            <div class="calc-now"><span class="calc-label">Now</span><strong data-res="now">80%</strong></div>
            <div class="calc-after"><span class="calc-label">After skipping</span><strong data-res="after">74.4%</strong></div>
            <div class="meter" aria-hidden="true"><i class="meter-fill" data-meter></i><i class="meter-after" data-meter-after></i><i class="meter-goal" data-meter-goal></i></div>
            <p class="calc-verdict" data-res="verdict"></p>
          </div>
        </form>
      </div>
    </section>`;
}

function projectRow(p) {
  const search = [p.name, p.tagline, p.description, p.category, p.status, ...(p.platforms || [])].join(" ").toLowerCase();
  return `<li class="row" data-search="${esc(search)}">
      <a href="/apps/${encodeURIComponent(p.slug)}/">
        <img class="app-icon" src="${iconSrc(p)}" alt="${esc(p.name)} app icon" width="64" height="64" loading="lazy">
        <span class="row-main">
          <span class="row-title">${esc(p.name)}</span>
          <span class="row-text">${esc(p.tagline || p.description || "")}</span>
        </span>
        <span class="row-meta">${statusPill(p)}<span class="row-platform">${esc((p.platforms || []).join(", "))}</span></span>
      </a>
    </li>`;
}

/* -------------------------------------------------------------------- pages */

function homePage() {
  const featured = projects.find((p) => p.featured) || projects[0];
  const repoURL = `https://github.com/${repoName(featured.repo)}`;
  const others = projects.filter((p) => p !== featured);

  const body = `
    <section class="hero">
      <div class="wrap hero-copy">
        <h1>Android apps, built in the&nbsp;open.</h1>
        <p class="lede">I'm Skywa1ker404. I make small apps and publish the source. The first is ${esc(featured.name)}, ${esc(featured.blurb || featured.tagline)}</p>
        <div class="actions">
          <a class="btn btn-primary" href="/apps/${encodeURIComponent(featured.slug)}/"><span>See ${esc(featured.name)}</span></a>
          ${extBtn(GITHUB, "Source on GitHub", "btn btn-secondary", I.code)}
        </div>
      </div>
      ${contours()}
    </section>

    ${showcaseSection(featured, { id: "see-it", heading: `${featured.name}, screen by screen` })}

    <section class="section" aria-labelledby="building">
      <div class="wrap">
        <h2 id="building">In progress</h2>
        <article class="feature">
          <img class="app-icon app-icon-lg" src="${iconSrc(featured)}" alt="${esc(featured.name)} app icon" width="132" height="132">
          <div class="feature-body">
            <h3><a href="/apps/${encodeURIComponent(featured.slug)}/">${esc(featured.name)}</a></h3>
            <p class="feature-tagline">${esc(featured.tagline || "")}</p>
            <p>${esc(featured.description)}</p>
            <dl class="facts">
              <div><dt>Status</dt><dd>${statusPill(featured)}</dd></div>
              <div><dt>Platform</dt><dd>${esc((featured.platforms || []).join(", ") || "—")}</dd></div>
              <div><dt>Licence</dt><dd>${esc(featured.license || "See repository")}</dd></div>
            </dl>
            <div class="actions">
              <a class="btn btn-primary" href="/apps/${encodeURIComponent(featured.slug)}/"><span>Project page</span></a>
              ${extBtn(repoURL, "Source")}
            </div>
          </div>
        </article>
        ${others.length ? `<ul class="rows rows-after">${others.map(projectRow).join("")}</ul>` : ""}
      </div>
    </section>

    <section class="section" aria-labelledby="install">
      <div class="wrap split">
        <div class="split-head">
          <h2 id="install">Installing without a store</h2>
          <p class="muted">Projects here ship as APK files on GitHub Releases, so there's no store review to wait on.</p>
        </div>
        ${installSteps(null)}
      </div>
    </section>

    <section class="section" aria-labelledby="support">
      <div class="wrap split">
        <div class="split-head">
          <h2 id="support">Free, and kept that way</h2>
        </div>
        <div>
          <p class="prose-lede">If an app saves you time, you can buy me a chai. If you'd rather not, a bug report or a star on GitHub helps just as much.</p>
          <div class="actions">
            ${extBtn(CHAI, "Buy me a chai", "btn btn-primary", I.cup)}
            <a class="btn btn-secondary" href="/support/"><span>Other ways to help</span></a>
          </div>
        </div>
      </div>
    </section>`;

  return shell({
    path: "/",
    title: `${NAME} — open-source Android apps`,
    description: `Open-source Android apps by Skywa1ker404, starting with ${featured.name}: ${featured.tagline} Install from GitHub releases or Obtainium.`,
    body,
    jsonld: {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: NAME,
      url: SITE + "/",
      author: { "@type": "Person", name: "Skywa1ker404", url: GITHUB },
    },
  });
}

function appsPage() {
  const showSearch = projects.length > 4;
  const body = `
    <section class="page-head">
      <div class="wrap">
        <h1>Apps</h1>
        <p class="lede">Every project here has its source on GitHub. Open one to see what it does, what it stores, and where to download it.</p>
      </div>
    </section>
    <section class="section section-tight">
      <div class="wrap">
        ${showSearch ? `<div class="search"><label for="project-search">Search projects</label><input id="project-search" type="search" data-project-search autocomplete="off"><p class="muted" data-result-count aria-live="polite"></p></div>` : ""}
        <ul class="rows" data-project-list>${projects.map(projectRow).join("")}</ul>
        ${showSearch ? `<p class="empty" data-empty hidden>No projects match that search.</p>` : ""}
        <p class="muted note">${projects.length === 1 ? "That's the only project so far. New ones are listed here when they're published." : "New projects are listed here when they're published."}</p>
      </div>
    </section>`;
  return shell({
    path: "/apps/",
    title: "Apps",
    description: "Open-source Android apps by Skywa1ker404. See what each one does, what it stores, and where to download it.",
    body,
  });
}

function appPage(p) {
  const repo = repoName(p.repo);
  const repoURL = `https://github.com/${repo}`;
  const path = `/apps/${p.slug}/`;
  const others = projects.filter((o) => o !== p);
  const list = (a) => (Array.isArray(a) ? a : []);
  const block = (items) =>
    items.map((it) => `<div class="entry"><h3>${esc(it.title)}</h3><p>${esc(it.content)}</p></div>`).join("");
  // Pictures are illustrations with invented content (see data/projects.json), so every block that shows them says so.
  const tour = list(p.tour);
  const fig = (it) => `<figure><img src="/${esc(it.image)}" alt="${esc(it.alt)}" width="${Number(it.width)}" height="${Number(it.height)}" loading="lazy" decoding="async"></figure>`;
  const shotsSection = showcaseSection(p, { id: "look-inside", heading: "A look inside" });
  const tourSection = tour.length ? `<section class="section" aria-labelledby="tour">
      <div class="wrap">
        <h2 id="tour">Feature tour</h2>
        <div class="tour">${tour.map(fig).join("")}</div>
      </div>
    </section>` : "";

  const body = `
    <section class="page-head app-head">
      <div class="wrap">
        <nav class="crumbs" aria-label="Breadcrumb"><a href="/apps/">Apps</a><span aria-hidden="true">/</span><span aria-current="page">${esc(p.name)}</span></nav>
        <div class="app-id">
          <img class="app-icon app-icon-xl" src="${iconSrc(p)}" alt="${esc(p.name)} app icon" width="144" height="144">
          <div>
            <h1>${esc(p.name)}</h1>
            <p class="lede">${esc(p.tagline || "")}</p>
            <div class="actions">
              <a class="btn btn-primary" href="${repoURL}/releases" target="_blank" rel="noopener noreferrer" data-download>${I.download}<span>Get the app</span></a>
              <button class="btn btn-secondary" type="button" data-changelog><span>Changelog</span></button>
              ${extBtn(repoURL, "Source", "btn btn-secondary", I.code)}
            </div>
          </div>
        </div>
        <dl class="facts facts-wide">
          <div><dt>Status</dt><dd>${statusPill(p)}</dd></div>
          <div><dt>Platform</dt><dd>${esc(list(p.platforms).join(", ") || "Not specified")}</dd></div>
          <div><dt>Licence</dt><dd>${esc(p.license || "See repository")}</dd></div>
          <div><dt>Latest release</dt><dd data-release-version>Checking…</dd></div>
          <div><dt>APK files</dt><dd data-apk-count>Checking…</dd></div>
        </dl>
      </div>
    </section>

    ${shotsSection}

    <section class="section section-tight" aria-labelledby="about-app">
      <div class="wrap split">
        <div class="split-head"><h2 id="about-app">About ${esc(p.name)}</h2></div>
        <div class="stack">
          <p class="prose-lede">${esc(p.description || "")}</p>
          ${block(list(p.details))}
        </div>
      </div>
    </section>

    ${list(p.features).length ? `<section class="section" aria-labelledby="features">
      <div class="wrap split">
        <div class="split-head"><h2 id="features">What it's for</h2></div>
        <div class="stack">${block(list(p.features))}</div>
      </div>
    </section>` : ""}

    ${p.demo === "bunk" ? mathsSection() : ""}

    ${tourSection}

    ${list(p.dataSafety).length ? `<section class="section" aria-labelledby="safety">
      <div class="wrap split">
        <div class="split-head">
          <h2 id="safety">Your data</h2>
          <p class="muted">Written by the developer. It isn't an independent security audit.</p>
        </div>
        <div class="stack">${block(list(p.dataSafety))}${p.privacySummary ? `<p class="muted">${esc(p.privacySummary)}</p>` : ""}</div>
      </div>${p.privacyImage ? `
      <div class="wrap tour">${fig(p.privacyImage)}</div>` : ""}
    </section>` : ""}

    <section class="section" aria-labelledby="install-app">
      <div class="wrap split">
        <div class="split-head"><h2 id="install-app">Install ${esc(p.name)}</h2><p class="muted">The files below come straight from the latest GitHub release.</p></div>
        <div>
          <div class="apk-list" data-apk-list hidden></div>
          ${installSteps(p)}
        </div>
      </div>
    </section>

    <section class="section" aria-labelledby="releases">
      <div class="wrap split">
        <div class="split-head"><h2 id="releases">Releases</h2><p class="muted">Loaded from GitHub when you open this page.</p></div>
        <div data-release-list aria-live="polite">
          <p class="muted">Loading releases…</p>
          <noscript><p>Turn on JavaScript to see releases here, or <a href="${repoURL}/releases">read them on GitHub</a>.</p></noscript>
        </div>
      </div>
    </section>

    ${others.length ? `<section class="section" aria-labelledby="more">
      <div class="wrap"><h2 id="more">More projects</h2><ul class="rows">${others.slice(0, 3).map(projectRow).join("")}</ul></div>
    </section>` : ""}

    <dialog class="dialog" id="download-dialog" aria-labelledby="download-title" data-repo="${esc(repoURL)}" data-name="${esc(p.name)}" data-obtainium="${p.obtainium ? "true" : "false"}">
      <div class="dialog-head">
        <h2 id="download-title">Download ${esc(p.name)}</h2>
        <button class="dialog-close" type="button" data-close aria-label="Close">×</button>
      </div>
      <div class="dialog-body" data-dialog-body></div>
    </dialog>
    <dialog class="dialog dialog-wide" id="changelog-dialog" aria-labelledby="changelog-title" data-repo="${esc(repoURL)}">
      <div class="dialog-head">
        <h2 id="changelog-title">${esc(p.name)} changelog</h2>
        <button class="dialog-close" type="button" data-close aria-label="Close">×</button>
      </div>
      <div class="dialog-body" data-changelog-body></div>
    </dialog>
    <div hidden data-app data-repo="${esc(repo)}"></div>`;

  return shell({
    path,
    title: p.name,
    description: `${p.description || p.tagline} ${list(p.platforms).join(", ")} app, ${p.license || "open source"}, ${p.status ? p.status.toLowerCase() : "source on GitHub"}.`.replace(/\s+/g, " "),
    body,
    ogType: "website",
    ogImage: p.ogImage,
    jsonld: {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: p.name,
      description: p.description,
      applicationCategory: "EducationalApplication",
      operatingSystem: list(p.platforms).join(", ") || "Android",
      url: SITE + path,
      image: SITE + "/" + String(p.icon || "").replace(/^\/+/, ""),
      license: p.license === "GPL-3.0" ? "https://www.gnu.org/licenses/gpl-3.0.html" : undefined,
      codeRepository: repoURL,
      author: { "@type": "Person", name: "Skywa1ker404", url: GITHUB },
    },
  });
}

function aboutPage() {
  const body = `
    <section class="page-head">
      <div class="wrap">
        <h1>One person, small apps, public&nbsp;source.</h1>
        <p class="lede">${esc(NAME)} is where I publish what I build, so you can see how each project works before you install it.</p>
      </div>
    </section>
    <section class="section section-tight">
      <div class="wrap split">
        <div class="split-head"><h2>What you'll find here</h2></div>
        <p class="prose-lede">Each project has its own page: what it's for, what it stores, its licence, and links to the source and the latest release.</p>
      </div>
    </section>
    <section class="section">
      <div class="wrap split">
        <div class="split-head"><h2>Open source first</h2></div>
        <p class="prose-lede">The repository is the authority on code, licence terms, issues and release history. When this site and a repository disagree, trust the repository.</p>
      </div>
    </section>
    <section class="section">
      <div class="wrap split">
        <div class="split-head"><h2>Downloads</h2></div>
        <p class="prose-lede">Download buttons point at published GitHub releases. A project marked <em>In development</em> may not have an APK yet, and its page will say so.</p>
      </div>
    </section>
    <section class="section">
      <div class="wrap split">
        <div class="split-head"><h2>Get in touch</h2></div>
        <div>
          <p class="prose-lede">The best place for questions and bug reports is the issue tracker of the project they're about.</p>
          <div class="actions">${extBtn(GITHUB, "Visit GitHub", "btn btn-primary", I.code)}</div>
        </div>
      </div>
    </section>`;
  return shell({
    path: "/about/",
    title: "About",
    description: `About ${NAME}: a home for small open-source Android apps, with the source and releases for each one.`,
    body,
  });
}

function supportPage() {
  const body = `
    <section class="page-head">
      <div class="wrap">
        <h1>Help keep it going.</h1>
        <p class="lede">These projects are made independently and are free to use. Support is appreciated and never required.</p>
      </div>
    </section>
    <section class="section section-tight">
      <div class="wrap">
        <ul class="rows rows-plain">
          <li class="row-static">
            <span class="row-glyph">${I.cup}</span>
            <div class="row-main"><h2 class="row-title">Buy me a chai</h2><p class="row-text">Pay through Buy Me a Chai. You'll leave this site to complete the payment.</p></div>
            ${extBtn(CHAI, "Buy a chai", "btn btn-primary")}
          </li>
          <li class="row-static">
            <span class="row-glyph">${I.star}</span>
            <div class="row-main"><h2 class="row-title">Support for free</h2><p class="row-text">Try the apps, report bugs, share feedback, or star a project so other people find it.</p></div>
            ${extBtn(GITHUB, "Open GitHub", "btn btn-secondary")}
          </li>
        </ul>
      </div>
    </section>`;
  return shell({
    path: "/support/",
    title: "Support",
    description: "Support independent open-source Android apps by Skywa1ker404: buy a chai, or help for free by reporting bugs and starring projects.",
    body,
  });
}

function privacyPage() {
  const h = (t, ...ps) => `<div class="entry-wide"><h2>${t}</h2>${ps.join("")}</div>`;
  const body = `
    <section class="page-head">
      <div class="wrap">
        <h1>Privacy</h1>
        <p class="lede">Last updated: ${PRIVACY_UPDATED}</p>
      </div>
    </section>
    <section class="section section-tight">
      <div class="wrap prose">
        ${h("About this website", `<p>${esc(NAME)} is a static website that presents software projects and links to their repositories, releases, and support pages. It has no visitor accounts and no contact form.</p>`)}
        ${h("What is stored in your browser", `<p>Your chosen light or dark theme is saved in your browser's local storage under the key <code>site-theme</code>, so the site can remember it. App pages also keep a short-lived copy of GitHub's release response in session storage (key prefix <code>releases:</code>) for about ten minutes, which avoids repeated requests and GitHub's rate limits. Session storage is cleared when you close the tab. If storage is unavailable, the site works without either.</p>`)}
        ${h("GitHub release information", `<p>App pages request public release information from the GitHub API to show version names, release notes, APK filenames, download links, and file sizes. Your browser connects to GitHub to make that request, and GitHub may process technical request data under its own policies.</p>`)}
        ${h("Fonts", `<p>The fonts (Bricolage Grotesque and Atkinson Hyperlegible Next) are served from this site. Your browser makes no request to a font provider.</p>`)}
        ${h("Hosting providers", `<p>This website may be hosted by GitHub Pages, Cloudflare Pages, or both. Hosting and security providers may process technical information such as IP addresses, request metadata, and security logs. Their own policies govern that processing.</p><p>${ext("https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement", "GitHub Privacy Statement")}</p><p>${ext("https://www.cloudflare.com/privacypolicy/", "Cloudflare Privacy Policy")}</p>`)}
        ${h("External links", `<p>Links to GitHub, Buy Me a Chai, Obtainium, app stores, or other services take you to third-party sites. Those services process information under their own policies, which this website doesn't control.</p>`)}
        ${h("Analytics and advertising", `<p>This website doesn't add analytics or advertising trackers. Hosting providers and external services may still process technical data independently. If analytics, embeds, or tracking tools are added, this policy will be updated first.</p>`)}
        ${h("App data safety", `<p>Data-safety descriptions on project pages are developer-provided summaries, not independent audits or official app-store declarations. Check the source repository, the current release, its permissions, and any store disclosure before relying on them.</p>`)}
        ${h("Changes", `<p>This policy may change when the site's features or data practices change. The date above is updated when it does.</p>`)}
        ${h("Contact", `<p>For questions about this site, use the ${ext(GITHUB, "public GitHub profile")}.</p>`)}
      </div>
    </section>`;
  return shell({
    path: "/privacy/",
    title: "Privacy",
    description: `Privacy information for ${NAME}: what the site stores in your browser, which services it contacts, and what it doesn't do.`,
    body,
  });
}

function notFoundPage() {
  const body = `
    <section class="page-head">
      <div class="wrap">
        <h1>That page isn't here.</h1>
        <p class="lede">The link may be old, or the address mistyped. These pages do exist:</p>
        <div class="actions">
          <a class="btn btn-primary" href="/"><span>Home</span></a>
          <a class="btn btn-secondary" href="/apps/"><span>Apps</span></a>
        </div>
      </div>
    </section>`;
  return shell({ path: "/404.html", title: "Page not found", description: `This page doesn't exist on ${NAME}. Go back to the home page or browse the apps.`, body, noindex: true });
}

/* ------------------------------------------------------------------- output */

write("index.html", homePage());
write("apps/index.html", appsPage());
for (const p of projects) write(`apps/${p.slug}/index.html`, appPage(p));
write("about/index.html", aboutPage());
write("support/index.html", supportPage());
write("privacy/index.html", privacyPage());
write("404.html", notFoundPage());

const urls = ["/", "/apps/", ...projects.map((p) => `/apps/${p.slug}/`), "/about/", "/support/", "/privacy/"];
write(
  "sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${SITE}${u}</loc></url>`)
    .join("\n")}\n</urlset>\n`
);

write(
  "manifest.webmanifest",
  JSON.stringify(
    {
      name: NAME,
      short_name: "Skywa1ker404",
      description: "Open-source Android apps, built in the open.",
      start_url: "/",
      display: "browser",
      background_color: "#0F1B13",
      theme_color: "#0F1B13",
      icons: [
        { src: "/assets/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/assets/icon-512.png", sizes: "512x512", type: "image/png" },
        { src: "/assets/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    },
    null,
    2
  ) + "\n"
);
