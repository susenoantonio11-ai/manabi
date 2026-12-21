"use client";

import { useRef } from "react";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import { AvatarArt } from "./landing-art";

/**
 * Tampilan testimoni sesuai mockup. BELUM ada ulasan asli yang terverifikasi, jadi semua kartu diberi label
 * "Contoh" dan nama "Contoh Pengguna" (aturan: jangan tampilkan testimoni palsu sebagai fakta).
 * Ganti isi SAMPLES dengan ulasan asli (dengan izin pengguna) saat sudah ada.
 */
const SAMPLES = [
  { quote: "Simulasi ujiannya terasa mirip suasana ujian. Analisis hasilnya juga membantu.", role: "Contoh peserta N3" },
  { quote: "Materinya lengkap, penjelasannya mudah dipahami, dan ada pendampingan dari Tim Sensei.", role: "Contoh peserta N4" },
  { quote: "Fitur マナビ先生 membantu ketika saya kesulitan memahami materi, bisa tanya kapan saja.", role: "Contoh peserta N2" },
  { quote: "Latihan kanji per modul membuat saya belajar lebih konsisten setiap hari.", role: "Contoh peserta N5" },
] as const;

export function TestimonialCarousel() {
  const track = useRef<HTMLDivElement>(null);
  const go = (dir: number) => {
    const el = track.current;
    if (!el) return;
    el.scrollBy({ left: dir * (el.clientWidth * 0.9), behavior: "smooth" });
  };
  return (
    <div className="lp-testi" data-testid="lp-testimonials">
      <button type="button" className="lp-testi-arrow is-left" onClick={() => go(-1)} aria-label="Testimoni sebelumnya">
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      <div className="lp-testi-track" ref={track}>
        {SAMPLES.map((s, i) => (
          <article key={i} className="lp-testi-card">
            <AvatarArt variant={(i % 3) as 0 | 1 | 2} className="lp-testi-avatar" />
            <div>
              <p className="lp-testi-quote">“{s.quote}”</p>
              <div className="lp-testi-foot">
                <span>
                  <b>Contoh Pengguna</b>
                  <small>{s.role}</small>
                </span>
                <span className="lp-stars" aria-label="Contoh penilaian">
                  {Array.from({ length: 5 }).map((_, k) => (
                    <Star key={k} aria-hidden />
                  ))}
                </span>
              </div>
            </div>
            <span className="lp-testi-tag">Contoh</span>
          </article>
        ))}
      </div>
      <button type="button" className="lp-testi-arrow is-right" onClick={() => go(1)} aria-label="Testimoni berikutnya">
        <ChevronRight className="size-5" aria-hidden />
      </button>
    </div>
  );
}
