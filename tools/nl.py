"""Makes the Dutch website (nl/) from the English pages. Run from anywhere: python -X utf8 tools/nl.py
Texts:  tools/nl/<page>.txt  = "NUMBER Dutch"; NUMBER = place in tools/nl/en.json (the English pieces).
        "[+]" = the faq icon; "@en=>nl@en=>nl" = replace only these parts of the English piece.
Titles: tools/nl_head.json   = page: [Dutch file, title, description, og:title, og:description]
After an English text changed: add the new piece as an extra line "English => Dutch" in tools/nl/extra.txt.
Pages that already had a Dutch version of their own are only given the right links."""
import re, os, json, glob, html, posixpath, sys
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
sys.path.insert(0, "tools")
from seg import segs, norm
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SITE = "https://circuittrace.app/"
rd = lambda f: open(f, encoding="utf8", newline="").read()
def wr(f, s):
    os.makedirs(os.path.dirname(f) or ".", exist_ok=True)
    open(f, "w", encoding="utf8", newline="").write(s)
HEAD = json.load(open("tools/nl_head.json", encoding="utf8"))
EN = json.load(open("tools/nl/en.json", encoding="utf8"))
ICON = '<span class="faq-icon">+</span>'
plain = lambda s: norm(html.unescape(re.sub(r"<[^>]+>", "", s.replace(ICON, ""))))

# ---- dictionaries -------------------------------------------------------------------------------
D, P = {}, {}
MENU = {"Features": "Functies", "Modes": "Modi", "Daily Puzzle": "Dagpuzzel", "Themes": "Thema's", "Puzzle Editor": "Puzzel-editor",
        "Achievements": "Prestaties", "Press": "Pers", "Download": "Downloaden", "Campaign": "Campagne", "Labyrinth": "Labyrint",
        "3D Cube": "3D-kubus", "Endless": "Eindeloos", "All modes": "Alle modi"}
for f, pieces in EN.items():
    n = "tools/nl/" + f.replace("/", "_") + ".txt"
    d = {int(a): b for a, b in (l.rstrip("\r\n").split(" ", 1) for l in open(n, encoding="utf8") if l.strip())}
    for i, en in enumerate(pieces):
        nl = d.get(i)
        if nl is None:
            if "mode-link" in en or "🏠 Home" in en:
                nl = re.sub(r"(>(?:\W+ )?)([A-Z3][\w ]*?)(?=( →|</a>| &amp;| &))", lambda m: m[1] + MENU.get(m[2], m[2]), en)
            else: nl = en
        elif nl.startswith("@"):
            out = en
            for r in nl[1:].split("@"):
                a, b = r.split("=>")
                if a not in out: print("PART NOT FOUND", f, i, a)
                out = out.replace(a, b)
            nl = out
        D[en] = nl.replace("[+]", ICON)
        P.setdefault(plain(en), plain(D[en]))
for l in open("tools/nl/extra.txt", encoding="utf8"):
    if " => " in l:
        a, b = l.rstrip("\r\n").split(" => ", 1)
        D[a] = b; P[plain(a)] = plain(b)

# ---- which page belongs to which ----------------------------------------------------------------
path = lambda f: re.sub(r"(^|/)index\.html$", r"\1", f)      # served path
TWIN = {path(e): path("nl/" + v[0]) for e, v in HEAD.items()}
GER = {}
alt = lambda h, l: (re.search(r'hreflang="%s" href="%s([^"]*)"' % (l, SITE), h) or [0, None])[1]
for f in glob.glob("**/*.html", recursive=True):
    f = f.replace("\\", "/"); h = rd(f)
    if f[:3] in ("nl/", "de/"): continue
    if alt(h, "nl") is not None and f not in HEAD: TWIN[path(f)] = alt(h, "nl")
    if alt(h, "de") is not None: GER[path(f)] = alt(h, "de")

def relink(h, at, to, own=None):
    """links written for page `at` (English or Dutch place) -> page `to`; pages with a Dutch version -> that version"""
    A, T = posixpath.dirname(at), posixpath.dirname(to)
    def f(m):
        a, u = m[1], m[2]
        if re.match(r"([a-z]+:|//|#|/|\$|\{)", u) or not u: return m[0]
        u, sep, tail = re.match(r"([^?#]*)([?#]?)(.*)", u, re.S).groups()
        p = posixpath.normpath(posixpath.join(A, u)) if u else at
        if p == ".": p = ""
        if u.endswith("/") or u in (".", "..", "./") : p = p.strip("/") + "/" if p else ""
        p = path(p)
        keep = m.group(0) and own and own(m.start())
        if not keep: p = TWIN.get(p, p)
        r = posixpath.relpath("/" + (p or "."), "/" + T) if p.strip("/") else posixpath.relpath("/", "/" + T)
        if p.endswith("/") or p == "": r = "./" if r == "." else r + "/"
        return '%s="%s"' % (a, r + sep + tail)
    return re.sub(r'\b(href|src|poster)="([^"]*)"', f, h)

HREF = lambda e, n: "".join('\n    <link rel="alternate" hreflang="%s" href="%s%s">' % (l, SITE, u) for l, u in
        [("en", e), ("nl", n)] + ([("de", GER[e])] if e in GER else []) + [("x-default", e)])
LANGJS = '\n    <script src="/assets/js/lang.js?v=1"></script>'
def head_links(h, e, n):
    h = re.sub(r'\s*<link rel="alternate" hreflang="[^"]*" href="[^"]*">', "", h)
    h = re.sub(r'\s*<script src="/assets/js/lang\.js[^>]*></script>', "", h)
    return re.sub(r'(<link rel="canonical"[^>]*>)', lambda m: m[1] + HREF(e, n) + LANGJS, h, count=1)
def switch(h, to_url, frm, code, name):
    if 'hreflang="%s" lang="%s">%s' % (code, code, name) in h.split("<footer")[-1]: return h
    r = posixpath.relpath("/" + (to_url or "."), "/" + posixpath.dirname(frm))
    if to_url.endswith("/") or not to_url: r += "/"
    return re.sub(r"(<footer.*?© 2026 Grounded Studio)", lambda m: m[1] + ' · <a href="%s" class="lang-switch" hreflang="%s" lang="%s">%s</a>' % (r, code, code, name), h, count=1, flags=re.S)

# ---- translate one page -------------------------------------------------------------------------
missing = {}
def tr_attr(h, f):
    def g(m):
        v = html.unescape(m[2]); n = P.get(norm(v))
        if n is None and (x := re.fullmatch(r"(.+) (badge|theme)", v)): n = ("Badge " if x[2] == "badge" else "Thema ") + x[1]
        if n is None: missing.setdefault(v, f); return m[0]
        return '%s="%s"' % (m[1], html.escape(n, quote=True).replace("&#x27;", "'"))
    return re.sub(r'(?<![\w-])(alt|aria-label|placeholder|title)="([^"]*[A-Za-z]{2}[^"]*)"', g, h)
def tr_json(o, f, e, dst, heads):
    if isinstance(o, dict):
        return {k: (v if k.startswith("@") or k in ("duration", "uploadDate", "datePublished", "dateModified", "embedUrl", "contentUrl", "thumbnailUrl", "logo")
                    else "nl" if k == "inLanguage" else tr_json(v, f, e, dst, heads)) for k, v in o.items()}
    if isinstance(o, list): return [tr_json(x, f, e, dst, heads) for x in o]
    if not isinstance(o, str): return o
    if o.startswith(SITE):
        u = o[len(SITE):]
        return o if u.startswith("assets/") else SITE + TWIN.get(u, u)
    if o.startswith("http"): return o
    t = heads.get(norm(html.unescape(o))) or P.get(norm(html.unescape(o)))
    if t is None:      # an faq answer without its last "more about" link
        for en in EN[f]:
            if plain(en).startswith(norm(o)): return plain(re.sub(r"\s*<a [^>]*>[^<]*</a>\.?\s*$", "", D[en]))
        missing.setdefault("LD: " + o, f); return o
    return t
def make(f):
    dst, title, desc, *og = HEAD[f]; dst = "nl/" + dst; e = path(f)
    ogt = (og[0] if og and og[0] else title); ogd = og[1] if len(og) > 1 else desc
    h = rd(f); i = h.index("<body"); hd, b = h[:i], h[i:]
    get = lambda rx: norm(html.unescape((re.search(rx, hd, re.S) or [0, ""])[1]))
    heads = {get(r"<title>(.*?)</title>"): title, get(r'name="description" content="([^"]*)"'): desc,
             get(r'og:title" content="([^"]*)"'): ogt, get(r'og:description" content="([^"]*)"') or "-": ogd}
    esc = lambda s: html.escape(s, quote=False).replace('"', "&quot;")
    hd = re.sub(r'<html lang="en[^"]*"', '<html lang="nl"', hd)
    hd = re.sub(r"<title>.*?</title>", lambda m: "<title>" + esc(title) + "</title>", hd, flags=re.S)
    for k, v in (("description", desc), ("og:title", ogt), ("og:description", ogd), ("twitter:title", ogt), ("twitter:description", ogd)):
        hd = re.sub(r'((?:name|property)="%s" content=")[^"]*"' % k, lambda m: m[1] + esc(v) + '"', hd)
    hd = hd.replace('content="en_US"', 'content="nl_NL"')
    hd = re.sub(r'((?:rel="canonical" href|og:url" content)=")[^"]*"', lambda m: m[1] + SITE + path(dst) + '"', hd)
    hd = re.sub(r'(<script type="application/ld\+json">)(.*?)(</script>)', lambda m: m[1] + json.dumps(tr_json(json.loads(m[2]), f, e, dst, heads), ensure_ascii=False) + m[3], hd, flags=re.S)
    # body: pieces first, then loose text next to icons, then attributes and scripts
    keep = []
    def hide(m): keep.append(m[0]); return "<!--K%d-->" % (len(keep) - 1)
    b = re.sub(r"<!-- xp:start.*?xp:end -->", hide, b, flags=re.S)
    b = re.sub(r' · <a href="[^"]*" class="lang-switch".*?</a>', "", b)
    out, last = [], 0
    for s, t in segs(b):
        en = norm(b[s:t])
        if en in D: out += [b[last:s], D[en]]; last = t
        else: missing.setdefault("SEG: " + en, f)
    b = "".join(out) + b[last:]
    def ld(m): return m[1] + json.dumps(tr_json(json.loads(m[2]), f, e, dst, heads), ensure_ascii=False) + m[3]
    b = re.sub(r'(<script type="application/ld\+json">)(.*?)(</script>)', ld, b, flags=re.S)
    b = re.sub(r"<script(?![^>]*ld\+json).*?</script>", lambda m: hide(re.match(r"(?s).*", script(m[0]))), b, flags=re.S)
    b = re.sub(r"(>)([^<>]*[A-Za-z]{2}[^<>]*)(?=<)", lambda m: m[1] + (D[norm(m[2])] if norm(m[2]) in D and norm(m[2]) not in ("Classic",) else m[2]), b)
    b = tr_attr(b, f)
    b = re.sub(r"<!--K(\d+)-->", lambda m: keep[int(m[1])], b)
    h = relink(hd + b, f, dst)
    h = re.sub(r'(assets/(?:img|screenshots)/[\w-]+?)(\.webp|\.jpg|\.png)', lambda m: m[1] + ("-nl" if os.path.exists(m[1] + "-nl" + m[2]) else "") + m[2], h)
    up = posixpath.relpath("/", "/" + posixpath.dirname(dst)) + "/"
    h = re.sub(r'(srcset=")([^"]*)"', lambda m: m[1] + re.sub(r"(?:\.\./)*(assets/)", lambda x: up + x[1], m[2]) + '"', h)
    h = head_links(h, e, path(dst))
    if e in GER: h = switch(h, GER[e], dst, "de", "Deutsch")
    wr(dst, switch(h, e, dst, "en", "English"))
JS = [l.rstrip("\r\n").split(" => ", 1) for l in open("tools/nl/scripts.txt", encoding="utf8") if " => " in l]
def script(s):
    if 'src="' in s[:200]: return s
    for a, b in JS: s = s.replace('"%s"' % a, json.dumps(b, ensure_ascii=False)).replace("'%s'" % a, json.dumps(b, ensure_ascii=False))
    return s

for f in HEAD: make(f)

# ---- English pages: hreflang, language switch, automatic Dutch ----------------------------------
for f in glob.glob("**/*.html", recursive=True):
    f = f.replace("\\", "/")
    if f in ("404.html", "friend/index.html"): continue
    e = path(f); h = o = rd(f)
    if f[:3] == "de/": h = re.sub(r'\s*<script src="/assets/js/lang\.js[^>]*></script>', "", h); h = re.sub(r'((?:<link rel="alternate"[^>]*>\s*)+)', lambda m: m[1].rstrip() + LANGJS + "\n    ", h, count=1)
    elif f[:3] == "nl/":
        if f[3:] in {v[0] for v in HEAD.values()}: continue
        en = next((a for a, b in TWIN.items() if b == e), None)
        if en is None: print("no English page for", f); continue
        h = head_links(h, en, e)
        sw = [m.span() for m in re.finditer(r'<a [^>]*class="lang-switch"[^>]*>', h)]
        h = relink(h, f, f, lambda x: any(a <= x < b for a, b in sw))
    elif e in TWIN: h = switch(head_links(h, e, TWIN[e]), TWIN[e], f, "nl", "Nederlands")
    else: print("no Dutch page for", f)
    if h != o: wr(f, h)

# ---- Dutch blog list in the order of the English one --------------------------------------------
x = rd("nl/blog/index.html"); cards = dict((m[1], m[0]) for m in re.finditer(r'<a href="([^"]+)" class="card".*?</a>', x, re.S))
BADGE = {}
eb = rd("blog/index.html"); new = []
for m in re.finditer(r'<a href="([^"]+)" class="card"(.*?)</a>', eb, re.S):
    n = TWIN["blog/" + m[1]].split("/")[-1]
    if n not in cards:
        p = rd("nl/blog/" + n); t = re.search(r"<h1[^>]*>(.*?)</h1>", p, re.S)[1].strip().rstrip(".")
        d = re.search(r'name="description" content="([^"]*)"', p)[1]
        cls, bt = re.search(r'<span class="badge ([\w-]+)">(.*?)</span>', m[2], re.S).groups(); bt = P.get(plain(bt), plain(bt))
        cards[n] = ('<a href="%s" class="card" style="padding: 32px; text-decoration: none; color: inherit; display: block;">\n                <span class="badge %s">%s</span>\n'
          '                <h2 class="mt-4 mb-3" style="font-size: 1.5rem;">%s</h2>\n                <p>%s</p>\n                <p class="mt-4" style="color: var(--accent); font-weight: 600;">Lees het artikel →</p>\n            </a>') % (n, cls, bt, t, d)
    new.append(n)
rest = [c for c in cards if c not in new]
if rest: print("only in the Dutch list:", rest)
a = x.index('<a href="%s" class="card"' % re.search(r'<a href="([^"]+)" class="card"', x)[1]); z = x.rindex("</a>", 0, x.index("</section>", a)) + 4
x = x[:a] + "\n\n            ".join(cards[c] for c in new + rest) + x[z:]
wr("nl/blog/index.html", x)

# ---- sitemap ------------------------------------------------------------------------------------
s = rd("sitemap.xml")
for e, n in TWIN.items():
    if SITE + n + "</loc>" in s: continue
    m = re.search(r"[ \t]*<url>\s*<loc>%s</loc>.*?</url>\r?\n" % re.escape(SITE + e), s, re.S)
    if not m: print("not in the sitemap:", e); continue
    u = re.sub(r"\s*<(video:video|image:image)>.*?</\1>", "", m[0], flags=re.S).replace(SITE + e + "</loc>", SITE + n + "</loc>")
    u = re.sub(r"<lastmod>[^<]*", "<lastmod>" + os.environ.get("DAY", "2026-12-31"), u)
    s = s.replace("</urlset>", u + "</urlset>")
wr("sitemap.xml", s)
for v, f in missing.items(): print("NO DUTCH", f, "|", v[:170])
