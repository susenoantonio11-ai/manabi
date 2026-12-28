/** Tulisan yang keluar layar, keluar kotaknya, atau bertumpuk di dalam `root`. Dijalankan di halaman: p.evaluate(messy, ".rb"). */
export const messy = (root) => {
  const out = [], rects = [];
  const vis = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === "none" || s.visibility === "hidden" || s.opacity === "0" || s.clipPath !== "none") return false; } return true; };
  const layer = (e) => { for (let x = e; x; x = x.parentElement) { const q = getComputedStyle(x).position; if (q === "fixed" || q === "sticky") return x; } return null; };
  const W = innerWidth;
  for (const R of document.querySelectorAll(root)) {
    const w = document.createTreeWalker(R, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode()); ) {
      const t = n.textContent.trim(); const e = n.parentElement;
      if (!t || e.closest(".sr-only, option, [aria-hidden] text, rt, .nr-body, .nr-lead, .mss-head p, .is-vertical .nr-text, .jp-scale small") || !vis(e)) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      for (const b of r.getClientRects()) {
        if (b.width < 1) continue;
        if (!e.closest(".t-mean-pick .t-sf") && (b.left < -0.5 || b.right > W + 0.5)) out.push(`KELUAR LAYAR "${t.slice(0, 30)}" ${Math.round(b.left)}..${Math.round(b.right)}`);
        const box = e.closest("button, .rb-btn, li, label, p, h1, h2, h3, .rb-ln, dd, dt, section, header, td");
        if (box) { const c = box.getBoundingClientRect(); if (b.left < c.left - 1 || b.right > c.right + 1 || (box.matches("button, .rb-btn") && (b.top < c.top - 1 || b.bottom > c.bottom + 1))) out.push(`KELUAR KOTAK "${t.slice(0, 30)}" di ${box.className || box.tagName}`); }
        const sc = e.closest(".rb-desk, .scr-dict-words, .mss-body, .v-ready-text, .kf-packs, .kf-chars, .rk .mnb-scroll, .jp .mnb-scroll, .t-mean, .nr .mnb-scroll, .nr-card.is-panel"); if (sc) { const c = sc.getBoundingClientRect(); if (b.bottom > c.bottom || b.top < c.top) continue; }
        if (e.closest(".nr-par, .nr-lines")) continue; // furigana menjorok ke huruf sebelahnya, judul tegak rapat
        rects.push({ b, e, t, l: layer(e) });
      }
    }
  }
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const A = rects[i], B = rects[j]; if (A.l !== B.l || A.e === B.e || (A.e.closest("ruby") && A.e.closest("ruby") === B.e.closest("ruby"))) continue;
    const x = Math.min(A.b.right, B.b.right) - Math.max(A.b.left, B.b.left), y = Math.min(A.b.bottom, B.b.bottom) - Math.max(A.b.top, B.b.top);
    const h = Math.min(A.b.height, B.b.height);
    if (x > 2 && y > h * 0.35) out.push(`TUMPUK "${A.t.slice(0, 20)}" x "${B.t.slice(0, 20)}" ${Math.round(x)}x${Math.round(y)}`);
  }
  if (document.documentElement.scrollWidth > innerWidth) out.push("GESER SAMPING " + document.documentElement.scrollWidth);
  return [...new Set(out)].slice(0, 12);
};
