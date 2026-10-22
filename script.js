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
    body: String(r.body || "").slice(0, 4000),
    assets: (r.assets || []).map((a) => ({ name: a.name, size: a.size, browser_download_url: a.browser_download_url })),
  });

  async function fetchReleases(repo) {
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error("Invalid repository name");
    const key = `releases:${repo}`;

    try {
      const cached = JSON.parse(sessionStorage.getItem(key));
      if (cached && Date.now() - cached.t < CACHE_TTL) return cached.d;
    } catch {
      /* No usable cache. */
    }

    const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=10`, {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (res.status === 403 || res.status === 429) {
      const error = new Error("GitHub rate limit");
      error.rateLimited = true;
      throw error;
    }
    if (res.status === 404) return [];
    if (!res.ok) throw new Error(`GitHub returned ${res.status}`);

    const data = (await res.json()).filter((r) => !r.draft).map(slim);
    try {
      sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), d: data }));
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

  const state = { apks: [] };

  function renderReleaseList(container, releases, repoURL) {
    if (!releases.length) {
      container.innerHTML = `<p>No release has been published yet. Watch the <a href="${escapeHTML(repoURL)}" target="_blank" rel="noopener noreferrer">repository on GitHub</a> to hear when one is.</p>`;
      return;
    }
    container.innerHTML = releases
      .map((r) => {
        const title = r.name || r.tag_name || "Release";
        const notes = r.body.trim() ? escapeHTML(r.body.trim().slice(0, 1500)) + (r.body.length > 1500 ? "…" : "") : "No release notes were provided.";
        return `<details class="release">
          <summary><span>${escapeHTML(title)}${r.prerelease ? " (pre-release)" : ""}</span><span class="muted">${escapeHTML(formatDate(r.published_at))}</span></summary>
          <div class="release-body">
            <pre>${notes}</pre>
            <a href="${escapeHTML(safeURL(r.html_url))}" target="_blank" rel="noopener noreferrer">View this release on GitHub</a>
          </div>
        </details>`;
      })
      .join("");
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
      const releases = await fetchReleases(repo);
      const latest = releases[0];

      state.apks = (latest?.assets || [])
        .filter((a) => /\.apk$/i.test(a.name))
        .map((a) => ({ name: a.name, size: a.size, variant: apkVariant(a.name), url: safeURL(a.browser_download_url) }))
        .filter((a) => a.url !== "#")
        .sort((a, b) => Number(b.variant.startsWith("Universal")) - Number(a.variant.startsWith("Universal")));

      if (version) version.textContent = latest ? latest.tag_name || latest.name || "Latest" : "None yet";
      if (apkCount) apkCount.textContent = state.apks.length ? `${state.apks.length} file${state.apks.length === 1 ? "" : "s"}` : "None yet";
      if (list) renderReleaseList(list, releases, repoURL);
    } catch (error) {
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

    document.addEventListener("click", (event) => {
      const trigger = event.target.closest("[data-download]");
      if (!trigger || !state.apks.length) return; /* No APK known: follow the link to GitHub. */

      event.preventDefault();
      const obtainium =
        dialog.dataset.obtainium === "true"
          ? `<a class="btn btn-secondary" href="obtainium://add?url=${encodeURIComponent(repoURL)}"><span>Add to Obtainium</span></a>`
          : "";

      body.innerHTML = `
        <p class="muted">Choose the file for your phone. If you're unsure, pick Universal.</p>
        <div>${state.apks
          .map(
            (a) => `<div class="apk">
              <div><strong>${escapeHTML(a.variant)}</strong><small>${escapeHTML(a.name)}, ${escapeHTML(formatBytes(a.size))}</small></div>
              <a class="btn btn-primary" href="${escapeHTML(a.url)}"><span>Download</span><span class="sr-only"> ${escapeHTML(a.name)}</span></a>
            </div>`
          )
          .join("")}</div>
        <div class="actions">
          ${obtainium}
          <a class="btn btn-secondary" href="${escapeHTML(repoURL)}/releases" target="_blank" rel="noopener noreferrer"><span>All releases</span></a>
        </div>`;
      dialog.showModal();
    });

    dialog.addEventListener("click", (event) => {
      if (event.target === dialog || event.target.closest("[data-close]")) dialog.close();
    });
  }

  /* ------------------------------------------------------------- init */

  initTheme();
  initYear();
  initSearch();
  initDownloadDialog();
  initReleases();
})();
