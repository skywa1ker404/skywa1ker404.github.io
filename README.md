# skywa1ker404.github.io

Skywa1ker404's Studio: open-source Android apps, built in the open. A static site for GitHub Pages with no runtime dependencies.

## Editing

Pages are generated, so edit the sources and rebuild:

| Change | Edit |
| --- | --- |
| Page copy, layout, header, footer, meta tags | `scripts/build.mjs` |
| Apps and their details | `data/projects.json` |
| Look and feel | `styles.css` |
| Behaviour (theme, search, releases) | `script.js` |

```bash
npm run build      # regenerate every .html, sitemap.xml, manifest
npm run audit      # build, then check links, alt text, landmarks, SEO/Open Graph, JS and JSON safety
npm run serve      # http://localhost:8000
npm run assets     # re-render icons and the share image (needs playwright)
```

Commit the generated files: GitHub Pages serves the repository root. The `Check site` workflow fails if they're out of date.

### Adding an app

Add an object to `data/projects.json` (copy Absencium's), put its icon in `assets/`, run `npm run build`. The app gets its own page, a row on `/apps/`, and a sitemap entry. A search box appears on `/apps/` once there are more than four projects.

## What `npm run audit` enforces

- every `target="_blank"` link has `rel="noopener noreferrer"`
- every image has meaningful alt text and dimensions
- one `<main>`, labelled `<nav>`s, one `<h1>` per page, no skipped heading levels
- a unique title and description, canonical URL, and Open Graph and Twitter tags with absolute https URLs on every page
- no secret-like strings in `script.js`, `projects.json` or the build script
- `fetch()` uses absolute https URLs, and nothing unescaped reaches `innerHTML`

## Design tooling

- **UI/UX Pro Max skill** is installed in `.claude/skills/` (`npm i -g ui-ux-pro-max-cli`, then `uipro init --ai claude`).
- **21st.dev CLI**:

  ```bash
  npm i -g @21st-dev/cli
  21st login                      # opens the browser, saves a token locally
  ```

  In CI or scripts, skip login: set `API_KEY_21ST` (see `.env.example`) or pass `--api-key $API_KEY_21ST`.
  Design rules for this project live in `.21st/design.json`; `npm run design:review` runs its local UI checks.

## Credits

Fonts: Bricolage Grotesque and Atkinson Hyperlegible Next, both under the SIL Open Font License (licences in `assets/fonts/`).
