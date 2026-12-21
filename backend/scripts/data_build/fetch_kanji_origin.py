#!/usr/bin/env python3
"""Ambil bagian "Glyph origin" English Wiktionary (CC BY-SA 4.0) untuk daftar kanji MANABI.
Output: JSON {char: {...}} di argv[2]. Bisa dilanjutkan (resume) bila file sudah ada."""
import json, re, sys, time, threading, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import lxml.html

UA = "MANABI-edu-data-build/1.0 (https://github.com/susenoantonio11-ai; open-licensed kanji origins)"
chars = list(open(sys.argv[1], encoding="utf-8").read().strip())
out_path = sys.argv[2]
try:
    res = json.load(open(out_path, encoding="utf-8"))
except FileNotFoundError:
    res = {}
lock = threading.Lock()
last = [0.0]
GAP = float(sys.argv[3]) if len(sys.argv) > 3 else 0.35

def get(url):
    for attempt in range(6):
        with lock:
            wait = last[0] + GAP - time.time()
            if wait > 0: time.sleep(wait)
            last[0] = time.time()
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Api-User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=40) as r:
                return r.status, r.read().decode("utf-8")
        except urllib.error.HTTPError as e:
            if e.code == 404: return 404, ""
            if e.code == 429 or e.code >= 500:
                time.sleep(10 * (attempt + 1)); continue
            raise
        except Exception:
            time.sleep(5 * (attempt + 1))
    raise RuntimeError("gagal: " + url)

DROP = "table, style, .mw-editsection, sup.reference, .mw-collapsible, .NavFrame, .NavHead, figure, .thumb, link, .maintenance-line, h1, h2, h3, h4, h5, h6"

def clean(sec):
    for x in sec.cssselect(DROP):
        x.drop_tree()
    for x in sec.cssselect("section"):
        x.drop_tree()
    parts = []
    for x in sec.iter("p", "li"):
        t = re.sub(r"\s+", " ", x.text_content()).strip()
        if t: parts.append(("• " if x.tag == "li" else "") + t)
    return "\n".join(parts)

def one(c):
    code, html = get("https://en.wiktionary.org/wiki/" + urllib.parse.quote(c, safe="") + "?action=render")
    if code == 404: return {"missing": True}
    m = re.search(r"revision id (\d+)", html)
    rev = int(m.group(1)) if m else 0
    root = lxml.html.fromstring("<div>" + html + "</div>")
    body = root.find_class("mw-parser-output")
    body = body[0] if body else root
    lang, found, see = None, {}, None
    kids = list(body)
    i = 0
    while i < len(kids):
        el = kids[i]
        cls = el.get("class") or ""
        if "mw-heading2" in cls:
            lang = el.text_content().strip()
        elif "mw-heading" in cls and lang and (el[0].get("id") or "").startswith("Glyph_origin") and lang not in found:
            wrap = lxml.html.fromstring("<div></div>")
            j = i + 1
            while j < len(kids) and "mw-heading" not in (kids[j].get("class") or ""):
                wrap.append(lxml.html.fromstring(lxml.html.tostring(kids[j], encoding="unicode")))
                j += 1
            found[lang] = wrap
        if lang == "Chinese" and see is None:
            mm = re.search(r"definitions of \S+\s*[–-]\s*see\s+([\u3400-\u9fff\U00020000-\U0002ffff])", el.text_content())
            if mm: see = mm.group(1)
        i += 1
    pick = next((l for l in ("Japanese", "Chinese", "Translingual") if l in found), None)
    r = {"rev": rev}
    if not pick:
        r["none"] = True
        r["see"] = see
        return r
    r["section"] = pick
    r["text"] = clean(found[pick])
    return r

def full(c):
    if c in res and "err" not in res[c]: return
    try:
        r = one(c)
        v = None
        if r.get("none"): v = r.get("see")
        elif r.get("text"):
            m = re.match(r"^(?:Simplified|Shinjitai|Variant)[^.\n]*?from ([\u3400-\u9fff\U00020000-\U0002ffff])", r["text"])
            if m: v = m.group(1)
        if v and v != c:
            vo = one(v)
            if vo.get("text"):
                r["variant"] = {"char": v, "text": vo["text"], "section": vo["section"], "rev": vo["rev"]}
    except Exception as e:
        r = {"err": str(e)}
    with lock:
        res[c] = r
        if len(res) % 50 == 0:
            json.dump(res, open(out_path, "w", encoding="utf-8"), ensure_ascii=False)
            print(len(res), flush=True)

with ThreadPoolExecutor(3) as ex:
    list(ex.map(full, chars))
json.dump(res, open(out_path, "w", encoding="utf-8"), ensure_ascii=False)
print("done", len(res), sum(1 for r in res.values() if r.get("text")), sum(1 for r in res.values() if "err" in r))
