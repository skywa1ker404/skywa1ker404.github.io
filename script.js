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

  async function fetchReleases(repo) {
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error("Invalid repository name");
    const key = `releases2:${repo}`;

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
        return `<details class="release"${i === 0 ? " open" : ""}>
          <summary><span>${escapeHTML(title)}${r.prerelease ? " (pre-release)" : ""}</span><span class="muted">${escapeHTML(formatDate(r.published_at))}</span></summary>
          <div class="release-body">
            <div class="notes">${renderNotes(r.body)}</div>
            <a href="${escapeHTML(safeURL(r.html_url))}" target="_blank" rel="noopener noreferrer">View this release on GitHub</a>
          </div>
        </details>`;
      })
      .join("");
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
      state.ready = fetchReleases(repo);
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

  /* --------------------------------------------------------- motion */

  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* One phone that changes screen. Without this script the figures stay in a scrolling row. */
  function initShowcase() {
    $$("[data-showcase]").forEach((box) => {
      const phones = $$(".phone", box);
      if (phones.length < 2) return;
      const chips = $("[data-chips]", box);
      const title = $("[data-cap-title]", box);
      const text = $("[data-cap-text]", box);
      const bar = $("[data-bar]", box);
      const toggle = $("[data-showcase-toggle]", box);
      const stage = $(".showcase-stage", box);
      const SPAN = 5200;
      let index = 0;
      let playing = !calm.matches;
      let visible = true;
      let held = false;
      let timer = 0;
      let startedAt = 0;
      let left = SPAN;

      box.classList.add("is-live");
      phones.forEach((phone, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.setAttribute("role", "tab");
        b.textContent = phone.dataset.label;
        b.addEventListener("click", () => { go(i); });
        chips.append(b);
        phone.setAttribute("aria-hidden", i === 0 ? "false" : "true");
      });
      const tabs = $$("button", chips);

      function schedule() {
        clearTimeout(timer);
        bar.style.animation = "none";
        void bar.offsetWidth; /* Restart the bar. */
        if (!playing || !visible || held) { bar.style.animationPlayState = "paused"; return; }
        bar.style.animation = "";
        bar.style.animationDuration = `${left}ms`;
        bar.style.animationPlayState = "running";
        startedAt = performance.now();
        timer = setTimeout(() => go(index + 1), left);
      }
      function pause() {
        if (!timer) return;
        clearTimeout(timer);
        timer = 0;
        left = Math.max(300, left - (performance.now() - startedAt));
        bar.style.animationPlayState = "paused";
      }
      function go(next, user = true) {
        const to = (next + phones.length) % phones.length;
        const dir = to >= index ? 1 : -1;
        phones.forEach((phone, i) => {
          phone.classList.toggle("is-active", i === to);
          phone.classList.toggle("is-before", i !== to && (i < to || (to === 0 && i === phones.length - 1)));
          phone.setAttribute("aria-hidden", i === to ? "false" : "true");
        });
        stage.style.setProperty("--dir", String(dir));
        tabs.forEach((t, i) => {
          t.setAttribute("aria-selected", i === to ? "true" : "false");
          t.tabIndex = i === to ? 0 : -1;
        });
        title.textContent = phones[to].dataset.label;
        text.textContent = phones[to].dataset.text;
        index = to;
        left = SPAN;
        timer = 0;
        schedule();
      }

      toggle.addEventListener("click", () => {
        playing = !playing;
        toggle.setAttribute("aria-pressed", String(!playing));
        $("span", toggle).textContent = playing ? "Pause" : "Play";
        if (playing) { left = SPAN; schedule(); } else { pause(); }
      });
      chips.addEventListener("keydown", (e) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (e.key === "Home" || e.key === "End") {
          e.preventDefault();
          go(e.key === "Home" ? 0 : phones.length - 1);
        } else if (step) {
          e.preventDefault();
          go(index + step);
          tabs[index].focus();
        }
      });
      /* Hold the screen while the pointer or focus is on it. */
      const hold = (on) => { held = on; on ? pause() : (playing && visible && schedule()); };
      box.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && hold(true));
      box.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && hold(false));
      box.addEventListener("focusin", () => hold(true));
      box.addEventListener("focusout", () => hold(false));
      /* Swipe the phone. */
      let x0 = null;
      stage.addEventListener("pointerdown", (e) => { x0 = e.clientX; });
      stage.addEventListener("pointerup", (e) => {
        if (x0 === null) return;
        const dx = e.clientX - x0;
        x0 = null;
        if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
      });
      stage.addEventListener("pointercancel", () => { x0 = null; });
      /* Only run while it is on screen. */
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          visible ? (playing && !held && schedule()) : pause();
        }, { threshold: 0.35 }).observe(box);
      }
      if (calm.matches) { toggle.setAttribute("aria-pressed", "true"); $("span", toggle).textContent = "Play"; }
      go(0, false);
    });
  }

  /* The attendance sums, as the app shows them for one subject. */
  function initCalc() {
    const form = $("[data-calc]");
    if (!form) return;
    const val = (k) => Number($(`[data-in="${k}"]`, form).value);
    const out = (k) => $(`[data-out="${k}"]`, form);
    const res = (k) => $(`[data-res="${k}"]`, form);
    const meter = $("[data-meter]", form);
    const meterAfter = $("[data-meter-after]", form);
    const meterGoal = $("[data-meter-goal]", form);
    const shown = { now: 0, after: 0 };
    const frames = {};

    const tween = (key, el, to) => {
      cancelAnimationFrame(frames[key]);
      const from = shown[key];
      if (calm.matches || Math.abs(to - from) < 0.05) { shown[key] = to; el.textContent = `${to.toFixed(to % 1 ? 1 : 0)}%`; return; }
      const t0 = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - t0) / 380);
        const e = 1 - Math.pow(1 - k, 3);
        shown[key] = from + (to - from) * e;
        el.textContent = `${shown[key].toFixed(1)}%`;
        if (k < 1) frames[key] = requestAnimationFrame(step);
        else el.textContent = `${to.toFixed(to % 1 ? 1 : 0)}%`;
      };
      frames[key] = requestAnimationFrame(step);
    };

    const update = () => {
      const held = Math.max(1, Math.floor(val("held")) || 1);
      const attended = Math.min(held, Math.max(0, Math.floor(val("attended")) || 0));
      const goal = val("goal") / 100;
      const skip = val("skip");
      out("goal").textContent = `${Math.round(goal * 100)}%`;
      out("skip").textContent = `${skip} lecture${skip === 1 ? "" : "s"}`;

      const now = (attended / held) * 100;
      const after = (attended / (held + skip)) * 100;
      tween("now", res("now"), now);
      tween("after", res("after"), after);
      meter.style.setProperty("--w", `${now}%`);
      meterAfter.style.setProperty("--w", `${after}%`);
      meterGoal.style.setProperty("--w", `${goal * 100}%`);
      res("after").dataset.state = after >= goal * 100 ? "ok" : "low";
      res("now").dataset.state = now >= goal * 100 ? "ok" : "low";

      const buffer = Math.max(0, Math.floor(attended / goal - held + 1e-9));
      const need = Math.max(0, Math.ceil((goal * held - attended) / (1 - goal) - 1e-9));
      const pct = Math.round(goal * 100);
      res("verdict").textContent =
        now >= goal * 100
          ? buffer > 0
            ? `You can miss ${buffer} more lecture${buffer === 1 ? "" : "s"} and stay at ${pct}%.`
            : `You are right on your goal. Missing the next lecture takes you below ${pct}%.`
          : `Attend the next ${need} lecture${need === 1 ? "" : "s"} in a row to get back to ${pct}%.`;
    };
    form.addEventListener("input", update);
    form.addEventListener("submit", (e) => e.preventDefault());
    update();
  }

  /* Things fade and rise into place as they scroll in. Nothing is hidden unless this script runs. */
  function initReveal() {
    if (calm.matches || !("IntersectionObserver" in window)) return;
    const targets = $$(
      "main .section > .wrap > h2, main .section > .wrap > p, .entry, .steps li, .tour figure, .rows .row, .feature, .facts > div, .calc, .apk-list, .release, .showcase, .prose > *, .page-head .wrap > *"
    );
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    targets.forEach((el, i) => {
      el.dataset.reveal = "";
      el.style.setProperty("--i", String(i % 5));
      io.observe(el);
    });
  }

  /* A thin progress line, and a slow drift of the hills on the home page. */
  function initScroll() {
    if (calm.matches) return;
    const line = document.createElement("div");
    line.className = "scroll-progress";
    line.setAttribute("aria-hidden", "true");
    document.body.prepend(line);
    const art = $(".hero-art");
    let queued = false;
    const paint = () => {
      queued = false;
      const max = document.documentElement.scrollHeight - innerHeight;
      line.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
      if (art && scrollY < innerHeight * 1.2) art.style.transform = `translate3d(0, ${(scrollY * 0.12).toFixed(1)}px, 0)`;
    };
    addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(paint); } }, { passive: true });
    paint();
  }

  /* Pictures lean toward the pointer. Mouse only. */
  function initTilt() {
    if (calm.matches || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    $$(".tour figure").forEach((fig) => {
      fig.addEventListener("pointermove", (e) => {
        const r = fig.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        fig.style.setProperty("--ry", `${(x * 4).toFixed(2)}deg`);
        fig.style.setProperty("--rx", `${(-y * 4).toFixed(2)}deg`);
      });
      fig.addEventListener("pointerleave", () => { fig.style.removeProperty("--ry"); fig.style.removeProperty("--rx"); });
    });
  }

  /* ------------------------------------------------------------- init */

  initTheme();
  initYear();
  initSearch();
  initDownloadDialog();
  initChangelog();
  initReleases();
  initShowcase();
  initCalc();
  initReveal();
  initScroll();
  initTilt();
})();
