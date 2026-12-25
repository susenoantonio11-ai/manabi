/**
 * Tulisan Jepang tidak boleh diterjemahkan otomatis oleh browser (user 2026-12-25, docs/111).
 * Skrip ini memberi translate="no" pada setiap elemen yang langsung memuat huruf Jepang, di semua halaman,
 * termasuk isi yang muncul belakangan. Teks bahasa lain tetap boleh diterjemahkan.
 * Dipasang sekali di app/layout.tsx sebelum isi halaman, supaya tandanya ada lebih dulu daripada terjemahan.
 */
export function keepJapanese(dev: boolean) {
  // Hiragana, katakana, kanji, dan katakana setengah lebar. Titik tengah (・) saja tidak dihitung.
  const JA = /[\u3041-\u309f\u30a1-\u30fa\u30fc-\u30ff\u3005-\u3007\u3400-\u4dbf\u4e00-\u9fff\uff66-\uff9f]/;
  const MARK = "data-ja-keep";
  const HINTS = ["placeholder", "title", "alt", "aria-label"];

  const check = (el: Element | null) => {
    if (!el || el === document.documentElement || el === document.body || /^(SCRIPT|STYLE)$/.test(el.tagName)) return;
    const own = el.hasAttribute(MARK);
    if (!own && el.hasAttribute("translate")) return;
    let ja = !el.firstElementChild && HINTS.some((h) => JA.test(el.getAttribute(h) ?? ""));
    for (let n = el.firstChild; n && !ja; n = n.nextSibling) ja = n.nodeType === 3 && JA.test(n.nodeValue ?? "");
    if (ja === own) return;
    if (ja) {
      el.setAttribute("translate", "no");
      el.setAttribute(MARK, "");
    } else {
      el.removeAttribute("translate");
      el.removeAttribute(MARK);
    }
  };
  const scan = (root: Node) => {
    if (root.nodeType === 3) return check(root.parentElement);
    if (root.nodeType !== 1) return;
    check(root as Element);
    (root as Element).querySelectorAll("*").forEach(check);
  };
  const start = () => {
    scan(document.documentElement);
    new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === "childList") {
          check(m.target as Element);
          m.addedNodes.forEach(scan);
        } else check(m.type === "attributes" ? (m.target as Element) : m.target.parentElement);
      }
    }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: HINTS });
  };
  // Mode pengembangan menunggu halaman selesai dimuat supaya React tidak memperingatkan atribut tambahan.
  if (dev && document.readyState !== "complete") window.addEventListener("load", () => setTimeout(start, 500));
  else start();
}

/** Halaman sedang diterjemahkan browser (Chrome dan Edge memberi tanda ini pada <html>). */
export function isBrowserTranslated() {
  const root = document.documentElement;
  return /\btranslated-(ltr|rtl)\b/.test(root.className) || root.hasAttribute("_msttexthash");
}
