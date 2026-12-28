"use client";

/** Kertas sertifikat (docs/136): kertas krem bertitik timbul dengan daun MANABI, cap, dan kode QR. */
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";

const RED = "#c71925";
const DOT = 7;
/** Garis luar daun MANABI, sama dengan public/brand/manabi-daun.svg. */
const LEAF = [
  50, 7, 56.5, 17, 63.5, 14.8, 61.8, 34, 71, 26, 73.3, 29, 83, 27, 79.4, 38, 85, 41.5, 75, 50.5, 83, 59.5, 66, 67.5, 52, 64, 48, 64, 34, 67.5, 17, 59.5, 25, 50.5, 15, 41.5, 20.6, 38, 17, 27, 26.7, 29,
  29, 26, 38.2, 34, 36.5, 14.8, 43.5, 17,
];

/** Petak titik yang berada di dalam daun, digabung per baris. */
function leafPath(width: number, height: number, scale: number, left: number, top: number) {
  const points = LEAF.flatMap((v, i) => (i % 2 ? [] : [[left + v * scale, top + LEAF[i + 1] * scale]]));
  const inside = (x: number, y: number) => {
    let hit = false;
    points.forEach(([a, b], i) => {
      const [p, q] = points[(i + 1) % points.length];
      if (b > y !== q > y && x < ((p - a) * (y - b)) / (q - b) + a) hit = !hit;
    });
    return hit;
  };
  let path = "";
  for (let row = 0; row * DOT < height; row++) {
    let from: number | null = null;
    for (let col = 0; col <= Math.ceil(width / DOT); col++) {
      const hit = inside(col * DOT + DOT / 2, row * DOT + DOT / 2);
      if (hit && from === null) from = col;
      if (!hit && from !== null) {
        path += `M${from * DOT} ${row * DOT}H${col * DOT}v${DOT}H${from * DOT}z`;
        from = null;
      }
    }
  }
  return path;
}

const SIZE = { portrait: [794, 1123], landscape: [1123, 794] } as const;
export type Shape = keyof typeof SIZE;
const leaves: Partial<Record<Shape, string>> = {};
const leafOf = (shape: Shape) => (leaves[shape] ??= shape === "portrait" ? leafPath(794, 1123, 6.1, 52, 330) : leafPath(1123, 794, 6.2, 251, 92));

const BEADS = [
  ...Array.from({ length: 86 }, (_, i) => 31 + (i * 1061) / 85).flatMap((x) => [[x, 31], [x, 763]]),
  ...Array.from({ length: 58 }, (_, i) => 31 + ((i + 1) * 732) / 59).flatMap((y) => [[31, y], [1092, y]]),
];

function Dots({ shape }: { shape: Shape }) {
  const id = useId().replace(/[^\w-]/g, "");
  const [w, h] = SIZE[shape];
  const dot = (name: string, r: number, light: string, shade: string) => (
    <>
      <radialGradient id={`${id}${name}g`} cx=".36" cy=".32" r=".75">
        <stop offset="0" stopColor="#fffefb" />
        <stop offset=".45" stopColor={light} />
        <stop offset="1" stopColor={light} stopOpacity=".75" />
      </radialGradient>
      <pattern id={`${id}${name}`} width={DOT} height={DOT} patternUnits="userSpaceOnUse">
        <circle cx="4.05" cy="4.2" r={r + 0.25} fill={shade} />
        <circle cx="3.5" cy="3.5" r={r} fill={`url(#${id}${name}g)`} />
      </pattern>
    </>
  );
  return (
    <svg className="mlp-dots" viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <defs>
        {dot("a", 2.05, "#fbf5e6", "#d9c79c")}
        {dot("b", 2.75, "#fff8e6", "#c9b071")}
        {shape === "landscape" && (
          <>
            <radialGradient id={`${id}gold`} cx=".34" cy=".3" r=".8">
              <stop offset="0" stopColor="#fff6cf" />
              <stop offset=".4" stopColor="#e2b84c" />
              <stop offset="1" stopColor="#a87a1c" />
            </radialGradient>
            <g id={`${id}bead`}>
              <circle cx=".8" cy="1" r="4.6" fill="#b99b57" opacity=".55" />
              <circle r="4.2" fill={`url(#${id}gold)`} />
            </g>
          </>
        )}
      </defs>
      <rect width={w} height={h} fill="#f6eedb" />
      <rect width={w} height={h} fill={`url(#${id}a)`} />
      <path d={leafOf(shape)} fill="#f6eedb" />
      <path d={leafOf(shape)} fill={`url(#${id}b)`} />
      {shape === "landscape" && (
        <>
          {BEADS.map(([x, y]) => (
            <use key={`${x} ${y}`} href={`#${id}bead`} x={x} y={y} />
          ))}
          <rect x="20" y="20" width={w - 40} height={h - 40} rx="3" fill="none" stroke={RED} strokeWidth="2" />
        </>
      )}
    </svg>
  );
}

/**
 * Satu lembar A4. Isinya selalu disusun di ukuran asli lalu diperkecil utuh selebar tempatnya, jadi layar, ponsel, dan cetakan sama.
 */
export function Sheet({ shape = "portrait", className = "", label, lang, children }: { shape?: Shape; className?: string; label: string; lang: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [w, h] = SIZE[shape];
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / w));
    watch.observe(el);
    return () => watch.disconnect();
  }, [w]);
  return (
    <div ref={box} className={`mlp-fit is-${shape}`} style={{ aspectRatio: `${w} / ${h}`, "--s": scale } as CSSProperties}>
      <article className={`mlp is-${shape} ${className}`} aria-label={label} lang={lang}>
        <Dots shape={shape} />
        <div className="mlp-frame" />
        {children}
      </article>
    </div>
  );
}

/** Kode QR dari server: "ukuran|jalur". Pinggiran putihnya ikut digambar supaya mudah dipindai. */
export function Qr({ code, label }: { code: string; label: string }) {
  const [size, path] = code.split("|");
  const n = Number(size);
  return (
    <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} role="img" aria-label={label} shapeRendering="crispEdges" className="mlp-qr">
      <path d={`M-2-2h${n + 4}v${n + 4}h-${n + 4}z`} fill="#fff" />
      <path d={path} stroke="#111" fill="none" />
    </svg>
  );
}

/** Cap persegi 学び之印. */
export function Seal({ size, className }: { size: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="学び之印">
      <rect x="3" y="3" width="94" height="94" rx="4" fill="none" stroke={RED} strokeWidth="5" />
      {(
        [
          ["学", 71, 46],
          ["び", 71, 87],
          ["之", 29, 46],
          ["印", 29, 87],
        ] as const
      ).map(([c, x, y]) => (
        <text key={c} x={x} y={y} textAnchor="middle" className="mlp-seal" fill={RED}>
          {c}
        </text>
      ))}
    </svg>
  );
}

const DIGITS = "〇一二三四五六七八九";
/** 26 -> 二十六, untuk tanggal tulisan tegak. */
export function kanjiNumber(n: number): string {
  if (n >= 100) return [...String(n)].map((d) => DIGITS[Number(d)]).join("");
  const [tens, ones] = [Math.floor(n / 10), n % 10];
  return (tens > 1 ? DIGITS[tens] : "") + (tens ? "十" : "") + (ones || !tens ? DIGITS[ones] : "");
}
export const kanjiDigits = (text: string) => [...text].map((d) => DIGITS[Number(d)] ?? "").join("");
