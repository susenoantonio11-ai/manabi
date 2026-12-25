"use client";

/** Jalan delapan toko (docs/117). Rolling door terbuka begitu semua huruf papan namanya sudah dipelajari. Gambar buatan MANABI. */
import { opensAt, SHOPS } from "./intro-data";
import { SHOP_ART } from "./intro-street-art";

const STRIPES = Array.from({ length: 9 }, (_, i) => i);

export function IntroStreet({ lesson, picked, onPick, label }: { lesson: number; picked: number; onPick: (i: number, open: boolean) => void; label: (word: string, open: boolean) => string }) {
  return (
    <div className="im-street" data-testid="intro-street">
      {SHOPS.map((shop, i) => {
        const open = opensAt(shop) <= lesson;
        const letters = [...shop.word];
        const gap = Math.min(66, 272 / letters.length);
        return (
          <button key={shop.word} type="button" aria-pressed={i === picked} aria-label={label(shop.word, open)} data-open={open} onClick={() => onPick(i, open)} data-testid={`intro-shop-${i}`}>
            <svg viewBox="0 0 320 300" aria-hidden stroke="#111" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" fill="none">
              <path d="M0 24h320v236H0z" fill={shop.wall} />
              <path d="M0 0h320v24H0z" fill={shop.band === "#fff" ? "#1f8a5b" : shop.band} stroke="none" />
              <path d="M0 24h320" />
              <rect x="20" y="36" width="280" height="66" rx="4" fill={open ? "#fff" : "#e4e1d8"} />
              <g stroke="none" textAnchor="middle" fontWeight="700" fontSize={letters.length < 4 ? 52 : 48}>
                {letters.map((c, k) => (
                  <text key={k} x={160 + (k - (letters.length - 1) / 2) * gap} y="87" fill={shop.lessons[k] <= lesson ? "#111" : "#8a8477"}>
                    {c}
                  </text>
                ))}
              </g>
              <path d="M28 124h264v132H28z" fill="#fffaf0" />
              {SHOP_ART[i]}
              <svg x="28" y="124" width="264" height="132" viewBox="0 0 264 132">
                <g className="im-shutter" style={{ transform: `translateY(${open ? -122 : 0}px)` }}>
                  <path d="M0 0h264v132H0z" fill="#aab2ba" />
                  <path d="M0 28h264M0 44h264M0 60h264M0 76h264M0 92h264M0 108h264" stroke="#7b848d" strokeWidth="2" />
                  <path d="M0 120h264v12H0z" fill="#6b747d" />
                  <path d="M116 126h32" />
                </g>
              </svg>
              <path d="M28 124h264v132H28z" />
              {STRIPES.map((k) => (
                <path key={k} d={`M${16 + k * 32} 112h32v18c0 14-32 14-32 0z`} fill={k % 2 ? "#fff" : shop.band} />
              ))}
              <path d="M0 258h320v42H0z" fill="#cfc8b8" />
              <path d="M80 260l-10 40M240 260l10 40" stroke="#a59d8b" strokeWidth="2" />
              <path d="M0 258h320" />
            </svg>
          </button>
        );
      })}
    </div>
  );
}
