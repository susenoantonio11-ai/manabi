"use client";

import { useRef } from "react";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import { AvatarArt } from "./landing-art";
import { useLandingText } from "./use-landing-text";

/**
 * Tampilan testimoni sesuai mockup. BELUM ada ulasan asli yang terverifikasi, jadi semua kartu diberi label
 * "Contoh" dan nama "Contoh Pengguna" (aturan: jangan tampilkan testimoni palsu sebagai fakta).
 * Ganti LANDING_TEXT.testi dengan ulasan asli (dengan izin pengguna) saat sudah ada.
 */
/** Level contoh tiap kartu; kutipan ada di LANDING_TEXT.testi.quotes (urutan sama). */
const LEVELS = ["N3", "N4", "N2", "N5"] as const;

export function TestimonialCarousel() {
  const { T } = useLandingText();
  const track = useRef<HTMLDivElement>(null);
  const go = (dir: number) => {
    const el = track.current;
    if (!el) return;
    el.scrollBy({ left: dir * (el.clientWidth * 0.9), behavior: "smooth" });
  };
  return (
    <div className="lp-testi" data-testid="lp-testimonials">
      <button type="button" className="lp-testi-arrow is-left" onClick={() => go(-1)} aria-label={T.testi.prev}>
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      <div className="lp-testi-track" ref={track}>
        {LEVELS.map((level, i) => (
          <article key={i} className="lp-testi-card">
            <AvatarArt variant={(i % 3) as 0 | 1 | 2} className="lp-testi-avatar" />
            <div>
              <p className="lp-testi-quote">“{T.testi.quotes[i]}”</p>
              <div className="lp-testi-foot">
                <span>
                  <b>{T.testi.name}</b>
                  <small>{T.testi.role.replace("{level}", level)}</small>
                </span>
                <span className="lp-stars" aria-label={T.testi.rating}>
                  {Array.from({ length: 5 }).map((_, k) => (
                    <Star key={k} aria-hidden />
                  ))}
                </span>
              </div>
            </div>
            <span className="lp-testi-tag">{T.testi.tag}</span>
          </article>
        ))}
      </div>
      <button type="button" className="lp-testi-arrow is-right" onClick={() => go(1)} aria-label={T.testi.next}>
        <ChevronRight className="size-5" aria-hidden />
      </button>
    </div>
  );
}
