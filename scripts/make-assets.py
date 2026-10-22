#!/usr/bin/env python3
"""Render the PNG icons and the social-share image (assets/og.png).

Needs: python3 + playwright (pip install playwright && playwright install chromium).
Run from the repository root AFTER `node scripts/build.mjs`:

    python3 scripts/make-assets.py
"""
import functools, http.server, pathlib, re, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
handler.log_message = lambda *a, **k: None
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}"

mark = '<path d="M6 21.5h20" stroke="#EDDCBC" stroke-width="2.4" stroke-linecap="round"/><path d="M10.5 21.5a5.5 5.5 0 0 1 11 0Z" fill="#EDDCBC"/>'
def icon(px, rounded):
    rx = ' rx="8"' if rounded else ""
    return f'<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="{px}" height="{px}" viewBox="0 0 32 32"><rect width="32" height="32"{rx} fill="#17291D"/>{mark}</svg></body>'

art = re.search(r'<svg class="hero-art".*?</svg>', (ROOT / "index.html").read_text(), re.S).group(0)
og = f"""<!doctype html><link rel="stylesheet" href="{base}/styles.css">
<style>
  :root{{--bg:#0f1b13;--text:#eddcbc;--muted:#a8b5a3}}
  html,body{{margin:0;width:1200px;height:630px;overflow:hidden;background:var(--bg);color:var(--text)}}
  .hero-art{{position:absolute;left:0;right:0;bottom:0;width:1200px;height:380px}}
  .sun{{animation:none!important}}
  .t{{position:absolute;left:72px;top:64px}}
  .b{{display:flex;align-items:center;gap:16px;font:700 30px var(--display);letter-spacing:-.02em}}
  .b svg{{width:46px;height:46px}}
  h1{{margin:44px 0 0;font-size:112px;max-width:900px;line-height:.98}}
</style>
<div class="t"><div class="b"><svg viewBox="0 0 32 32"><path d="M4 22.5h24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M9.5 22.5a6.5 6.5 0 0 1 13 0Z" fill="currentColor"/></svg>Skywa1ker404's Studio</div>
<h1>Android apps, built in the open.</h1></div>{art}"""

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1200, "height": 630})
    pg.set_content(og); pg.wait_for_timeout(600)
    pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(300)
    pg.screenshot(path=str(ROOT / "assets/og.png"))
    for name, px, rounded in [("icon-192", 192, True), ("icon-512", 512, True), ("apple-touch-icon", 180, False)]:
        pg = b.new_page(viewport={"width": px, "height": px}); pg.set_content(icon(px, rounded))
        pg.screenshot(path=str(ROOT / f"assets/{name}.png"), omit_background=True)
    b.close()
server.shutdown()
print("assets written")
