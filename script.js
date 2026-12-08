/* Skywa1ker404's Studio
   Pages are prerendered by scripts/build.mjs, so this file only adds behaviour:
   theme toggle, project search, and live release data from GitHub. */
(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const escapeHTML = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  const safeURL = (value) => {
    try {
      const url = new URL(value);
      return url.protocol === "https:" || url.protocol === "http:" ? url.href : "#";
    } catch {
      return "#";
    }
  };

  /* ------------------------------------------------------------ theme */

  const THEME_KEY = "site-theme";
  const root = document.documentElement;
  const dark = window.matchMedia("(prefers-color-scheme: dark)");
  const currentTheme = () => root.dataset.theme || (dark.matches ? "dark" : "light");

  function labelToggle() {
    const next = currentTheme() === "dark" ? "light" : "dark";
    $$("[data-theme-toggle]").forEach((btn) => btn.setAttribute("aria-label", `Switch to ${next} theme`));
  }

  function initTheme() {
    labelToggle();
    dark.addEventListener?.("change", labelToggle);
    document.addEventListener("click", (event) => {
      if (!event.target.closest("[data-theme-toggle]")) return;
      const next = currentTheme() === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        /* Storage can be unavailable; the theme still applies for this visit. */
      }
      labelToggle();
    });
  }

  /* ------------------------------------------------------------- misc */

  function initYear() {
    $$("[data-year]").forEach((el) => (el.textContent = String(new Date().getFullYear())));
  }

  function initSearch() {
    const input = $("[data-project-search]");
    if (!input) return;
    const rows = $$("[data-project-list] [data-search]");
    const count = $("[data-result-count]");
    const empty = $("[data-empty]");

    const run = () => {
      const q = input.value.trim().toLowerCase();
      let shown = 0;
      rows.forEach((row) => {
        const match = !q || row.dataset.search.includes(q);
        row.hidden = !match;
        if (match) shown += 1;
      });
      if (count) count.textContent = `${shown} of ${rows.length} projects`;
      if (empty) empty.hidden = shown > 0;
    };
    input.addEventListener("input", run);
    run();
  }

  /* --------------------------------------------------------- releases */

  const CACHE_TTL = 10 * 60 * 1000;

  const slim = (r) => ({
    tag_name: r.tag_name,
    name: r.name,
    prerelease: r.prerelease,
    published_at: r.published_at,
    html_url: r.html_url,
    body: String(r.body || "").slice(0, 6000),
    assets: (r.assets || []).map((a) => ({ name: a.name, size: a.size, browser_download_url: a.browser_download_url })),
  });

  async function fetchReleases(repo, slug) {
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error("Invalid repository name");
    const key = `releases2:${repo}`;

    try {
      const cached = JSON.parse(sessionStorage.getItem(key));
      if (cached && Date.now() - cached.t < CACHE_TTL) return cached.d;
    } catch {
      /* No usable cache. */
    }

    /* GitHub first, so a new release shows up straight away. If GitHub can't be reached or limits this
       network, fall back to the copy saved in releases/<slug>.json (scripts/fetch-releases.mjs). */
    const saved = async () => {
      if (!slug) return null;
      try {
        const res = await fetch(`/releases/${encodeURIComponent(slug)}.json`, { cache: "no-cache" });
        if (!res.ok) return null;
        const list = await res.json();
        return Array.isArray(list) ? list : null;
      } catch {
        return null;
      }
    };

    let res;
    try {
      res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=10`, {
        headers: { Accept: "application/vnd.github+json" },
      });
    } catch (error) {
      const fallback = await saved();
      if (fallback) return fallback;
      throw error;
    }
    if (res.status === 403 || res.status === 429) {
      const fallback = await saved();
      if (fallback) return fallback;
      const error = new Error("GitHub rate limit");
      error.rateLimited = true;
      throw error;
    }
    if (res.status === 404) return [];
    if (!res.ok) {
      const fallback = await saved();
      if (fallback) return fallback;
      throw new Error(`GitHub returned ${res.status}`);
    }

    const data = (await res.json()).filter((r) => !r.draft).map(slim);
    try {
      if (data.length) sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), d: data }));
    } catch {
      /* Caching is optional. */
    }
    return data;
  }

  const formatBytes = (n) => {
    const size = Number(n) || 0;
    if (size < 1024) return `${size} B`;
    if (size < 1024 ** 2) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / 1024 ** 2).toFixed(1)} MB`;
  };

  const formatDate = (iso) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime())
      ? ""
      : new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "numeric" }).format(d);
  };

  function apkVariant(file) {
    const n = file.toLowerCase();
    if (n.includes("universal")) return "Universal (works on any phone)";
    if (/arm64[-_]?v8a/.test(n)) return "arm64-v8a (most recent phones)";
    if (/armeabi[-_]?v7a|armv7/.test(n)) return "armeabi-v7a (older 32-bit phones)";
    if (/x86[-_]?64/.test(n)) return "x86_64 (emulators, some tablets)";
    if (/(^|[-_.])x86([-_.]|$)/.test(n)) return "x86";
    return file;
  }

  /* Release notes are written in Markdown. Everything is escaped first, then a small safe subset is turned into HTML. */
  function renderNotes(text) {
    const inline = (line) =>
      escapeHTML(line)
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (m, label, href) => `<a href="${escapeHTML(safeURL(href.replace(/&amp;/g, "&")))}" target="_blank" rel="noopener noreferrer">${label}</a>`);
    let html = "";
    let open = false;
    for (const raw of String(text || "").split(/\r?\n/)) {
      const line = raw.trim();
      const item = line.match(/^[-*]\s+(.*)$/);
      if (item) {
        if (!open) { html += "<ul>"; open = true; }
        html += `<li>${inline(item[1])}</li>`;
        continue;
      }
      if (open) { html += "</ul>"; open = false; }
      const head = line.match(/^#{1,6}\s+(.*)$/);
      if (head) html += `<h4>${inline(head[1])}</h4>`;
      else if (line) html += `<p>${inline(line)}</p>`;
    }
    if (open) html += "</ul>";
    return html || "<p>No release notes were provided.</p>";
  }

  const state = { apks: [], ready: null };

  /* Most phones made in the last several years are 64-bit ARM. */
  const recommended = (variant) => /arm64/i.test(variant);

  function renderReleaseList(container, releases, repoURL) {
    if (!releases.length) {
      container.innerHTML = `<p>No release has been published yet. Watch the <a href="${escapeHTML(repoURL)}" target="_blank" rel="noopener noreferrer">repository on GitHub</a> to hear when one is.</p>`;
      return;
    }
    container.innerHTML = releases
      .map((r, i) => {
        const title = r.name || r.tag_name || "Release";
        return `<details class="release"${i === 0 ? ' open data-open="true"' : ""}>
          <summary><span class="release-title">${escapeHTML(title)}${r.prerelease ? " (pre-release)" : ""}</span><span class="muted">${escapeHTML(formatDate(r.published_at))}</span><svg class="chev" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></summary>
          <div class="release-body"><div class="release-inner">
            <div class="notes">${renderNotes(r.body)}</div>
            <a href="${escapeHTML(safeURL(r.html_url))}" target="_blank" rel="noopener noreferrer">View this release on GitHub</a>
          </div></div>
        </details>`;
      })
      .join("");
    container.querySelectorAll("details.release").forEach(animateDetails);
  }

  /* Opens and closes a release block by animating its height. The browser's own toggle runs instead
     when the device asks for reduced motion. */
  function animateDetails(details) {
    const summary = details.querySelector("summary");
    const body = details.querySelector(".release-body");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let anim = null;

    details.addEventListener("toggle", () => {
      if (!anim) details.dataset.open = String(details.open);
    });

    summary.addEventListener("click", (event) => {
      if (reduced.matches || !body.animate) return;
      event.preventDefault();
      const opening = !details.open;
      if (anim) anim.cancel();
      details.dataset.open = String(opening);
      if (opening) details.open = true;
      const full = body.scrollHeight;
      const frames = opening ? [{ height: "0px", opacity: 0 }, { height: `${full}px`, opacity: 1 }] : [{ height: `${body.offsetHeight}px`, opacity: 1 }, { height: "0px", opacity: 0 }];
      body.style.overflow = "hidden";
      anim = body.animate(frames, { duration: 380, easing: "cubic-bezier(0.3, 1, 0.4, 1)" });
      const done = () => {
        if (!opening) details.open = false;
        body.style.overflow = "";
        anim = null;
      };
      anim.onfinish = done;
      anim.oncancel = () => {
        body.style.overflow = "";
        anim = null;
      };
    });
  }

  const apkRow = (a) => `<div class="apk${recommended(a.variant) ? " apk-best" : ""}">
      <div><strong>${escapeHTML(a.variant)}</strong>${recommended(a.variant) ? ' <span class="tag">Recommended</span>' : ""}<small>${escapeHTML(a.name)}, ${escapeHTML(formatBytes(a.size))}</small></div>
      <a class="btn ${recommended(a.variant) ? "btn-primary" : "btn-secondary"}" href="${escapeHTML(a.url)}"><span>Download</span><span class="sr-only"> ${escapeHTML(a.name)}</span></a>
    </div>`;

  function renderApkList(apks) {
    $$("[data-apk-list]").forEach((box) => {
      if (!apks.length) return;
      box.innerHTML = apks.map(apkRow).join("");
      box.hidden = false;
    });
  }

  async function initReleases() {
    const holder = $("[data-app]");
    if (!holder) return;

    const repo = holder.dataset.repo;
    const repoURL = safeURL(`https://github.com/${repo}`);
    const version = $("[data-release-version]");
    const apkCount = $("[data-apk-count]");
    const list = $("[data-release-list]");

    try {
      state.ready = fetchReleases(repo, holder.dataset.slug);
      const releases = await state.ready;
      const latest = releases[0];

      state.apks = (latest?.assets || [])
        .filter((a) => /\.apk$/i.test(a.name))
        .map((a) => ({ name: a.name, size: a.size, variant: apkVariant(a.name), url: safeURL(a.browser_download_url) }))
        .filter((a) => a.url !== "#")
        .sort((a, b) => Number(recommended(b.variant)) - Number(recommended(a.variant)));

      if (version) version.textContent = latest ? latest.tag_name || latest.name || "Latest" : "None yet";
      if (apkCount) apkCount.textContent = state.apks.length ? `${state.apks.length} file${state.apks.length === 1 ? "" : "s"}` : "None yet";
      if (list) renderReleaseList(list, releases, repoURL);
      renderApkList(state.apks);
    } catch (error) {
      state.failed = true;
      const message = error.rateLimited
        ? "GitHub is limiting requests from your network right now. Try again in a few minutes."
        : "Release information couldn't be loaded.";
      if (version) version.textContent = "Unavailable";
      if (apkCount) apkCount.textContent = "Unavailable";
      if (list) list.innerHTML = `<p>${message} You can still <a href="${escapeHTML(repoURL)}/releases" target="_blank" rel="noopener noreferrer">read the releases on GitHub</a>.</p>`;
    }
  }

  /* ----------------------------------------------------------- dialog */

  function initDownloadDialog() {
    const dialog = $("#download-dialog");
    if (!dialog || typeof dialog.showModal !== "function") return;

    const body = $("[data-dialog-body]", dialog);
    const repoURL = dialog.dataset.repo;

    document.addEventListener("click", async (event) => {
      const trigger = event.target.closest("[data-download]");
      if (!trigger || !state.ready) return; /* Releases are not being loaded on this page: follow the link. */

      event.preventDefault();
      body.innerHTML = '<p class="muted" aria-live="polite">Checking the latest release…</p>';
      dialog.showModal();
      try {
        await state.ready;
      } catch {
        /* Handled below: no APKs means a link to GitHub. */
      }

      if (!state.apks.length) {
        body.innerHTML = `<p>${state.failed ? "The release list couldn't be loaded." : "No APK has been published yet."} You can still open the releases on GitHub.</p>
          <div class="actions"><a class="btn btn-primary" href="${escapeHTML(repoURL)}/releases" target="_blank" rel="noopener noreferrer"><span>Open releases</span></a></div>`;
        return;
      }
      const obtainium =
        dialog.dataset.obtainium === "true"
          ? `<a class="btn btn-secondary" href="obtainium://add?url=${encodeURIComponent(repoURL)}"><span>Add to Obtainium</span></a>`
          : "";

      body.innerHTML = `
        <p class="muted">Choose the file for your phone. If you're unsure, pick arm64-v8a.</p>
        <div>${state.apks.map(apkRow).join("")}</div>
        <div class="actions">
          ${obtainium}
          <a class="btn btn-secondary" href="${escapeHTML(repoURL)}/releases" target="_blank" rel="noopener noreferrer"><span>All releases</span></a>
        </div>`;
    });

    dialog.addEventListener("click", (event) => {
      if (event.target === dialog || event.target.closest("[data-close]")) dialog.close();
    });
  }


  /* -------------------------------------------------------- changelog */

  function initChangelog() {
    const dialog = $("#changelog-dialog");
    if (!dialog || typeof dialog.showModal !== "function") return;
    const body = $("[data-changelog-body]", dialog);
    const repoURL = dialog.dataset.repo;

    document.addEventListener("click", async (event) => {
      if (!event.target.closest("[data-changelog]") || !state.ready) return;
      body.innerHTML = '<p class="muted" aria-live="polite">Loading the changelog from GitHub…</p>';
      dialog.showModal();
      try {
        const releases = await state.ready;
        body.innerHTML = releases.length
          ? releases
              .map(
                (r) => `<article class="log">
              <header><h3>${escapeHTML(r.name || r.tag_name || "Release")}${r.prerelease ? " (pre-release)" : ""}</h3><span class="muted">${escapeHTML(formatDate(r.published_at))}</span></header>
              <div class="notes">${renderNotes(r.body)}</div>
            </article>`
              )
              .join("")
          : `<p>No release has been published yet.</p>`;
      } catch {
        body.innerHTML = `<p>The changelog couldn't be loaded. You can <a href="${escapeHTML(repoURL)}/releases" target="_blank" rel="noopener noreferrer">read it on GitHub</a>.</p>`;
      }
    });
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog || event.target.closest("[data-close]")) dialog.close();
    });
  }

  /* ----------------------------------------------------------- motion */

  /* Blocks, rows and steps pop in once as they scroll into view. Only transform and opacity change,
     and nothing is hidden unless this script runs, so the page is complete without it. */
  function initReveal() {
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const targets = document.querySelectorAll(".mosaic .block, .rows .row, .steps li, .band, .gallery figure, .stack-cols .entry, .facts-wide");
    if (!targets.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("rv-in");
          io.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    targets.forEach((el) => {
      const siblings = Array.from(el.parentElement.children);
      el.style.setProperty("--i", String(Math.min(siblings.indexOf(el), 5)));
      el.classList.add("rv");
      /* Once it has popped in, drop the stagger so hover effects respond at once. */
      el.addEventListener("transitionend", (e) => {
        if (e.propertyName === "transform") el.classList.remove("rv", "rv-in");
      });
      io.observe(el);
    });
  }

  /* ------------------------------------------------------------- init */

  initTheme();
  initYear();
  initSearch();
  initDownloadDialog();
  initChangelog();
  initReleases();
  initReveal();
})();
