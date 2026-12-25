"""The site in English and every language of LANGS.

English is built as it always was, at /. Each other language is a copy of every page under
its own folder (/ro/, /de/ and so on), made from the English page after it is built:

- the texts found in src/i18n/*.tsv are put in that language: a whole element's content
  (a heading, a paragraph with its links), a bare piece of text, or an attribute a reader
  meets (aria-label, placeholder, title, alt, a description);
- links to the site's pages stay in that language's folder; files (/assets/, /data/,
  /api/) are shared;
- <html lang>, the canonical address and the hreflang links name the language, and the
  language switcher in the bar marks it;
- the scripts get the language, its folder and their own texts (window.AE_LANG, AE_BASE,
  AE_T) from /assets/js/lang-<lang>.js, loaded before them (a file, as the site's
  Content-Security-Policy allows no inline script).

A text with no translation stays English, so a new page is never blank. The tables hold one
row per text, separated by tabs: src/i18n/*.tsv has English, then ro, nl, fr, es; every later
language has a folder of its own, src/i18n/<lang>/*.tsv, with English and that language. A
language is on the site once its folder is there. # starts a comment; \\n is a new line.
%1, %2 ... stand for what a script puts in, and every language keeps the same ones.
"""
import html as htmllib
import json
import re
from pathlib import Path

FIRST = ["ro", "nl", "fr", "es"]        # the columns of src/i18n/*.tsv
# every language by its own name, in the order the list shows them
NAMES = {"en": "English", "ro": "Română", "nl": "Nederlands", "fr": "Français", "es": "Español",
         "de": "Deutsch", "pt": "Português", "pl": "Polski", "sv": "Svenska", "no": "Norsk",
         "da": "Dansk", "fi": "Suomi"}
# what <html lang> and hreflang call it, where that is not the folder's name
TAGS = {"no": "nb"}
_I18N = Path(__file__).resolve().parent.parent / "src" / "i18n"
LANGS = ["en"] + [c for c in NAMES if c in FIRST or (_I18N / c).is_dir()]


def tag_of(code):
    return TAGS.get(code, code)


SHARED = ("/assets/", "/data/", "/api/", "/iso/", "/robots.txt", "/sitemap.xml")
# elements whose whole content may be one text (with its inline links and emphasis)
BLOCKS = "h1|h2|h3|h4|p|li|dt|dd|figcaption|label|button|small|span|th|td|summary|a|b|strong|em|option|title|legend|blockquote"
ATTRS = ("aria-label", "placeholder", "title", "alt", "data-tip")


def load(src: Path):
    """{lang: {english: text}} from src/i18n/, checked; exits on a bad row"""
    cats, bad = {lang: {} for lang in LANGS[1:]}, []

    def read(table, langs):
        for n, line in enumerate(table.read_text(encoding="utf-8").splitlines(), 1):
            if not line.strip() or line.startswith("#"):
                continue
            parts = [p.replace("\\n", "\n") for p in line.split("\t")]
            at = f"{table.relative_to(src / 'i18n')}:{n}"
            if len(parts) != len(langs) + 1:
                bad.append(f"{at}: {len(parts)} cells, not {len(langs) + 1}")
                continue
            en, tr = parts[0], parts[1:]
            marks = sorted(re.findall(r"%\d", en))
            for lang, t in zip(langs, tr):
                if not t.strip():
                    bad.append(f"{at}: {lang} is empty")
                if sorted(re.findall(r"%\d", t)) != marks:
                    bad.append(f"{at}: {lang} keeps other %-marks than the English")
                if cats[lang].get(en, t) != t:
                    bad.append(f"{at}: {en!r} is translated otherwise in another row")
                cats[lang][en] = t

    for table in sorted((src / "i18n").glob("*.tsv")):
        read(table, FIRST)
    for lang in LANGS[1:]:
        for table in sorted((src / "i18n" / lang).glob("*.tsv")):
            read(table, [lang])
    if bad:
        raise SystemExit("src/i18n:\n  " + "\n  ".join(bad))
    return cats


def _norm(s):
    return re.sub(r"\s+", " ", s).strip()


def _key_of(inner):
    """an element's content as a catalog key: its text with the inline markup kept"""
    return _norm(inner)


def translate(doc: str, lang: str, cat: dict, js_keys: set) -> str:
    """the English page `doc` in `lang`"""
    # the tables hold a text as the page's HTML has it (inline links and all)
    norm = {_norm(k): v for k, v in cat.items()}
    pat = re.compile(rf"<({BLOCKS})(\s[^>]*)?>((?:(?!<\1[\s>]).)*?)</\1>", re.S)

    def block(m):
        tag, attrs, inner = m.group(1), m.group(2) or "", m.group(3)
        k = _key_of(inner)
        if not (k and k in norm):
            return m.group(0)
        # a translated heading is marked, so the pass over bare text below leaves it alone: a
        # word it keeps as in English ("Windows") is not taken for a text of the same spelling
        # ("Windows", the group of pages). In paragraphs that second pass stays wanted: it puts
        # a label of the desktop (<strong>Desktop</strong>) in the words the translated desktop shows.
        mark = ("\x02", "\x03") if tag in ("h1", "h2", "h3", "h4") else ("", "")
        return f"<{tag}{attrs}>{mark[0]}{norm[k]}{mark[1]}</{tag}>"

    # whole contents first: a heading, a paragraph with its links, a list item
    for _ in range(2):
        doc = pat.sub(block, doc)

    # bare pieces of text between tags, outside scripts and styles
    parts = re.split(r"(<script\b.*?</script>|<style\b.*?</style>|<pre\b.*?</pre>|<code\b.*?</code>|\x02.*?\x03)", doc, flags=re.S)
    for i in range(0, len(parts), 2):
        def text(m):
            raw = m.group(1)
            k = _norm(raw)
            if k and k in norm:
                lead = raw[:len(raw) - len(raw.lstrip())]
                trail = raw[len(raw.rstrip()):]
                return ">" + lead + norm[k] + trail + "<"
            return m.group(0)
        parts[i] = re.sub(r">([^<>]+)<", text, parts[i])
    doc = "".join(parts).replace("\x02", "").replace("\x03", "")

    # attributes a reader meets
    def attr(m):
        name, q, val = m.group(1), m.group(2), m.group(3)
        k = _norm(htmllib.unescape(val))
        if k in cat:
            return f'{name}={q}{htmllib.escape(cat[k], quote=True)}{q}'
        return m.group(0)
    doc = re.sub(rf'\b({"|".join(ATTRS)})=(["\'])(.*?)\2', attr, doc)
    # a description or title in <meta> (and the <title>): each " · " part on its own
    def meta(m):
        val = htmllib.unescape(m.group(3))
        out = " · ".join(cat.get(p.strip(), p.strip()) for p in val.split(" · ")) if " · " in val else cat.get(_norm(val), val)
        return f'{m.group(1)}{m.group(2)}{htmllib.escape(out, quote=True)}{m.group(2)}'
    doc = re.sub(r'(<meta (?:name|property)="(?:description|og:title|og:description)" content=)(")(.*?)"', meta, doc)
    doc = re.sub(r"<title>(.*?)</title>", lambda m: "<title>" + htmllib.escape(
        " · ".join(cat.get(p.strip(), p.strip()) for p in htmllib.unescape(m.group(1)).split(" · ")), quote=False) + "</title>", doc)
    return doc


def relink(doc: str, lang: str, base_url: str) -> str:
    """links to the site's pages stay in /<lang>/; shared files and other sites as they are"""
    pre = "/" + lang

    def href(m):
        attr, q, url = m.group(1), m.group(2), m.group(3)
        if url.startswith("/") and not url.startswith("//") and not url.startswith(SHARED) \
                and not re.match(rf"/({'|'.join(LANGS[1:])})(/|$)", url):
            url = pre + url
        return f"{attr}={q}{url}{q}"

    def tag(m):
        t = m.group(0)
        # the language switcher's links already name their language
        return t if "data-lang=" in t else re.sub(r'\b(href|action)=(["\'])(.*?)\2', href, t)
    doc = re.sub(r"<(?:a|form|link)\b[^>]*>", tag, doc)
    b = base_url.rstrip("/")
    doc = re.sub(rf'(<link rel="canonical" href="|<meta property="og:url" content="){re.escape(b)}(/[^"]*)"',
                 lambda m: f'{m.group(1)}{b}{pre}{m.group(2)}"', doc)
    return doc


def switcher(path: str, lang: str) -> str:
    """the language list for the page at `path` (its English path), `lang` marked: one button
    with the current code that opens the languages by name, on every screen (a <details>: it
    works without a script; site.js closes it on a tap outside and on Escape)"""
    def link(code):
        url = path if code == "en" else f"/{code}{path}"
        cur = ' aria-current="true"' if code == lang else ""
        return f'<a href="{url}" data-lang="{code}" hreflang="{tag_of(code)}" lang="{tag_of(code)}"{cur}><b>{code.upper()}</b>{NAMES[code]}</a>'
    names = "".join(link(c) for c in LANGS)
    chevron = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'
    return ('<div class="lang-switch" role="navigation" aria-label="Language">'
            f'<details class="lang-menu"><summary aria-label="Language: {NAMES[lang]}">{lang.upper()}{chevron}</summary>'
            f'<div class="lang-list">{names}</div></details></div>')


def head_bits(path: str, lang: str, base_url: str) -> str:
    """the hreflang links, and the script that tells the others the language (a file: the
    site's Content-Security-Policy allows no inline script)"""
    b = base_url.rstrip("/")
    alts = "".join(f'<link rel="alternate" hreflang="{tag_of(c)}" href="{b}{path if c == "en" else "/" + c + path}">' for c in LANGS)
    alts += f'<link rel="alternate" hreflang="x-default" href="{b}{path}">'
    return alts + f'<script src="/assets/js/lang-{lang}.js"></script>'


def lang_script(lang: str, js: dict) -> str:
    cfg = {"AE_LANG": lang, "AE_BASE": "" if lang == "en" else "/" + lang, "AE_T": js}
    return "// Generated by tools/i18n.py: this language for the site's scripts.\n" + \
        "".join(f"window.{k}={json.dumps(v, ensure_ascii=False)};\n" for k, v in cfg.items())


def localize(out: Path, src: Path, base_url: str):
    """every English page in `out` also in each other language, under out/<lang>/"""
    cats = load(src)
    js_keys = set(json.loads((src / "i18n" / "js-keys.json").read_text())) if (src / "i18n" / "js-keys.json").exists() else set()
    pages = [p for p in out.rglob("*.html") if p.relative_to(out).parts[0] not in LANGS[1:]]
    for lang in LANGS:
        js = {} if lang == "en" else {k: cats[lang][k] for k in js_keys if k in cats[lang]}
        (out / "assets" / "js").mkdir(parents=True, exist_ok=True)
        (out / "assets" / "js" / f"lang-{lang}.js").write_text(lang_script(lang, js), encoding="utf-8")
    for p in pages:
        rel = p.relative_to(out)
        path = "/" + str(rel).replace("\\", "/")
        path = path[: -len("index.html")] if path.endswith("index.html") else path
        en = p.read_text(encoding="utf-8")
        for lang in LANGS:
            doc = en.replace("<!--lang-switch-->", switcher(path, lang))
            doc = doc.replace('<script src="/assets/js/boot.js', head_bits(path, lang, base_url) + '<script src="/assets/js/boot.js', 1)
            if lang == "en":
                p.write_text(doc, encoding="utf-8")
                continue
            doc = translate(doc, lang, cats[lang], js_keys)
            doc = re.sub(r'<html lang="en"', f'<html lang="{tag_of(lang)}"', doc, count=1)
            doc = relink(doc, lang, base_url)
            dst = out / lang / rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            dst.write_text(doc, encoding="utf-8")
    return len(pages)
