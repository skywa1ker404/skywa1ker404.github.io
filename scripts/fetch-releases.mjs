/* Saves each project's published GitHub releases as releases/<slug>.json, so the site can show them without asking GitHub
   from every visitor's browser (anonymous requests are limited to 60 an hour per network). The site asks GitHub first and uses this copy only when GitHub is unreachable or limits the network. Refresh it after a release: node scripts/fetch-releases.mjs. */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const projects = JSON.parse(readFileSync(new URL("../data/projects.json", import.meta.url), "utf8"));
const token = process.env.GITHUB_TOKEN;
mkdirSync(new URL("../releases/", import.meta.url), { recursive: true });

const slim = (r) => ({
  tag_name: r.tag_name,
  name: r.name,
  prerelease: r.prerelease,
  published_at: r.published_at,
  html_url: r.html_url,
  body: String(r.body || "").slice(0, 6000),
  assets: (r.assets || []).map((a) => ({ name: a.name, size: a.size, browser_download_url: a.browser_download_url })),
});

let failed = false;
for (const p of projects) {
  const repo = String(p.repo || "").replace(/^https:\/\/github\.com\//, "").replace(/\/$/, "");
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) continue;
  const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=10`, {
    headers: { Accept: "application/vnd.github+json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  if (!res.ok) {
    console.error(`${repo}: GitHub returned ${res.status}; keeping the saved list`);
    failed = true;
    continue;
  }
  const data = (await res.json()).filter((r) => !r.draft).map(slim);
  writeFileSync(new URL(`../releases/${p.slug}.json`, import.meta.url), JSON.stringify(data, null, 1) + "\n");
  console.log(`${p.slug}: ${data.length} release(s)`);
}
process.exit(failed ? 1 : 0);
