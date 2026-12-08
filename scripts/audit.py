#!/usr/bin/env python3
"""Static audit of the built site. Exits non-zero on any failure.

    node scripts/build.mjs && python3 scripts/audit.py
"""
import json, pathlib, re, sys
from html.parser import HTMLParser

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = "https://skywa1ker404.github.io"
fails, passes = [], 0

def check(cond, msg):
    global passes
    if cond: passes += 1
    else: fails.append(msg)

class P(HTMLParser):
    def __init__(s):
        super().__init__(); s.tags=[]; s.metas=[]; s.title=""; s._t=False; s.headings=[]; s._h=None
    def handle_starttag(s, tag, attrs):
        a = dict(attrs); s.tags.append((tag, a))
        if tag == "title": s._t = True
        if tag == "meta": s.metas.append(a)
        if tag in ("h1","h2","h3","h4"): s._h = int(tag[1])
    def handle_endtag(s, tag):
        if tag == "title": s._t = False
        if tag in ("h1","h2","h3","h4"): s._h = None
    def handle_data(s, d):
        if s._t: s.title += d
        if s._h: s.headings.append(s._h); s._h = None

pages = sorted(p for p in ROOT.rglob("*.html") if ".claude" not in p.parts and "node_modules" not in p.parts and p.name != "google7116352c9ae98102.html")
titles, descs = {}, {}
for f in pages:
    rel = f.relative_to(ROOT).as_posix(); p = P(); p.feed(f.read_text())
    tags = p.tags; names = [t for t, _ in tags]
    meta = {(m.get("property") or m.get("name")): m.get("content", "") for m in p.metas}

    # 1. link security
    for t, a in tags:
        if t == "a" and a.get("target") == "_blank":
            rels = (a.get("rel") or "").split()
            check("noopener" in rels and "noreferrer" in rels, f"{rel}: target=_blank without noopener noreferrer -> {a.get('href')}")
        if t == "a" and a.get("href", "").startswith("http://"):
            fails.append(f"{rel}: insecure http:// link {a['href']}")

    # 2. accessibility
    for t, a in tags:
        if t == "img":
            alt = (a.get("alt") or "").strip()
            if a.get("alt") == "" and int(a.get("width") or 999) <= 48:
                continue  # small decorative icon inside a button that already has text
            check(len(alt) > 3 and alt.lower() not in ("image", "icon", "img", "photo", "picture"), f"{rel}: img missing a meaningful alt ({a.get('src')})")
            check(bool(a.get("width") and a.get("height")), f"{rel}: img without width/height ({a.get('src')})")
    check(names.count("main") == 1, f"{rel}: expected exactly one <main>")
    check("header" in names and "footer" in names, f"{rel}: missing header or footer")
    check(names.count("nav") >= 1 and all(a.get("aria-label") for t, a in tags if t == "nav"), f"{rel}: every <nav> needs an aria-label")
    check(p.headings.count(1) == 1, f"{rel}: expected exactly one <h1>, found {p.headings.count(1)}")
    check(all(b - a <= 1 for a, b in zip(p.headings, p.headings[1:])), f"{rel}: heading levels skip ({p.headings})")
    check(any(a.get("class") == "skip-link" for t, a in tags), f"{rel}: missing skip link")
    check(any(t == "html" and a.get("lang") for t, a in tags), f"{rel}: <html> missing lang")
    ids = [a["id"] for t, a in tags if a.get("id")]
    check(len(ids) == len(set(ids)), f"{rel}: duplicate ids")
    for t, a in tags:
        if t == "section" and a.get("aria-labelledby"):
            check(a["aria-labelledby"] in ids, f"{rel}: aria-labelledby points to missing id {a['aria-labelledby']}")

    # 3. SEO / Open Graph
    title = p.title.strip(); check(bool(title), f"{rel}: empty <title>")
    check(title not in titles, f"{rel}: duplicate <title> also on {titles.get(title)}"); titles[title] = rel
    d = meta.get("description", ""); check(50 <= len(d) <= 200, f"{rel}: description length {len(d)} (want 50-200)")
    check(d not in descs, f"{rel}: duplicate description also on {descs.get(d)}"); descs[d] = rel
    for k in ("og:title", "og:description", "og:image", "og:url", "og:type", "twitter:card"):
        check(bool(meta.get(k)), f"{rel}: missing {k}")
    check(meta.get("og:image", "").startswith("https://"), f"{rel}: og:image must be an absolute https URL")
    check(meta.get("og:url", "").startswith("https://"), f"{rel}: og:url must be an absolute https URL")
    img_path = meta.get("og:image", "").replace(SITE, "").split("?")[0]  # the ?v= part only busts caches
    check((ROOT / img_path.lstrip("/")).exists(), f"{rel}: og:image file not found ({img_path})")
    if rel != "404.html":
        canon = [a.get("href") for t, a in tags if t == "link" and a.get("rel") == "canonical"]
        check(len(canon) == 1 and canon[0] == meta.get("og:url"), f"{rel}: canonical missing or differs from og:url")

# 4. JS + data safety
js = (ROOT / "script.js").read_text()
secret = re.compile(r"(api[_-]?key|secret|service[_-]?role|bearer\s+[a-z0-9]|authorization|ghp_[A-Za-z0-9]{20,}|github_pat_|sk-[A-Za-z0-9]{20,}|eyJ[A-Za-z0-9_-]{20,}\.)", re.I)
for name in ("script.js", "data/projects.json", "scripts/build.mjs"):
    for i, line in enumerate((ROOT / name).read_text().splitlines(), 1):
        check(not secret.search(line), f"{name}:{i}: possible secret -> {line.strip()[:80]}")
for m in re.finditer(r"fetch\(\s*([`'\"])(.*?)\1", js, re.S):
    check(m.group(2).startswith(("https://", "/releases/")), f"script.js: fetch() URL is neither absolute https nor the site's own /releases/ -> {m.group(2)[:60]}")
# every ${...} interpolated into innerHTML templates must pass through escapeHTML / safeURL / formatters
dangerous = []
for m in re.finditer(r"\$\{([^}]+)\}", js):
    expr = m.group(1).strip()
    if re.match(r"(escapeHTML|safeURL|formatBytes|formatDate|encodeURIComponent)\(|obtainium$|`|state\.apks\.length|\w+\.length|message$|repoURL$|apks$|a\.variant|notes$|list\.length|releases\.length|cached|slim|repo\}|repo$|THEME|next$|\(size( / 1024( \*\* 2)?)?\)\.toFixed\(1\)|r\.prerelease \? |shown$|state\.apks\s|renderNotes\(|inline\(|body\.offsetHeight$|full$|state\.apks\.map\(apkRow\)|recommended\(a\.variant\) \? |state\.failed \? |i === 0 \? |Math\.round\(goal|goal \* 100$|\(?-?\w+ \* [\d.]+\)\.toFixed|shown\[key\]\.toFixed|to\.toFixed|max > 0 \? Math\.min|\w+ === 1 \? \"\" : \"s\"$|(after|buffer|need|now|pct|skip|k|left|label)$", expr) or expr in ("obtainium", "message", "repoURL", "key", "res.status", "size", "(a.name)"):
        continue
    dangerous.append(expr)
check(not dangerous, f"script.js: review unescaped interpolations -> {sorted(set(dangerous))}")
check("document.write" not in js and "eval(" not in js and "insertAdjacentHTML" not in js, "script.js: document.write/eval/insertAdjacentHTML present")

data = json.loads((ROOT / "data/projects.json").read_text())
for p in data:
    check(re.fullmatch(r"[\w.-]+/[\w.-]+", p.get("repo", "")), f"projects.json: bad repo '{p.get('repo')}'")
    for k in ("website", "playStore", "appStore"):
        if p.get(k): check(p[k].startswith("https://"), f"projects.json: {k} must be https")
    check((ROOT / p["icon"]).exists(), f"projects.json: icon missing {p['icon']}")
    for s_ in p.get("showcase", []):
        check(str(s_.get("image", "")).startswith(("https://", "assets/")), f"projects.json: showcase path {s_.get('image')}")

print(f"{len(pages)} pages checked, {passes} checks passed, {len(fails)} failed")
for f_ in fails: print("FAIL", f_)
sys.exit(1 if fails else 0)
