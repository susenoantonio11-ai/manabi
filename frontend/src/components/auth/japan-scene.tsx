import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

/**
 * Elemen visual halaman login/register bertema Jepang.
 * Semua posisi petal & partikel deterministik (tanpa Math.random) agar
 * markup server dan klien identik dan tidak ada hydration mismatch.
 */

// Generator acak deterministik (LCG) agar markup server dan klien identik (tanpa hydration mismatch),
// tapi posisi, ukuran, kecepatan, arah drift, dan opasitas tiap kelopak tetap bervariasi.
function seeded(seed: number) {
  let x = seed;
  return () => {
    x = (x * 1664525 + 1013904223) % 4294967296;
    return x / 4294967296;
  };
}
type Petal = { left: number; delay: number; dur: number; size: number; drift: number; opacity: number };
const PETALS: Petal[] = (() => {
  const r = seeded(20261212);
  return Array.from({ length: 22 }, (_, i) => ({
    // sebar merata per lajur + jitter supaya tidak menumpuk
    left: Math.round(((i + r()) / 22) * 1000) / 10,
    delay: Math.round(r() * 260) / 10,
    dur: 13 + Math.round(r() * 150) / 10,
    size: 9 + Math.round(r() * 10),
    drift: Math.round(-65 + r() * 130),
    opacity: Math.round((0.45 + r() * 0.4) * 100) / 100,
  }));
})();

/**
 * Kelopak sakura jatuh. Dekoratif saja: aria-hidden + pointer-events none, mati saat
 * prefers-reduced-motion. `count` = jumlah di desktop. Di layar < md hanya separuhnya
 * (mis. 22 -> 11) agar ringan di HP.
 */
export function SakuraPetals({ className, count = 22 }: { className?: string; count?: number }) {
  const list = PETALS.slice(0, Math.min(count, PETALS.length));
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 z-20 overflow-hidden", className)}>
      {list.map((p, i) => (
        <span
          key={i}
          // selang-seling: kelopak genap tampil di semua layar, ganjil hanya md ke atas
          className={cn("auth-petal", i % 2 === 1 && "hidden md:block")}
          style={
            {
              left: `${p.left}%`,
              width: p.size,
              height: p.size * 0.8,
              animationDuration: `${p.dur}s`,
              animationDelay: `-${p.delay}s`,
              "--drift": `${p.drift}px`,
              "--petal-op": p.opacity,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
