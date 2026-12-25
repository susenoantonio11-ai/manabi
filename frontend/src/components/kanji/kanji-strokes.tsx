"use client";

/** Goresan KanjiVG (public/kanjivg) untuk halaman Kanji Master Class: gambar diam, animasi, dan penilai satu goresan. */
import { useEffect, useState } from "react";
import { strokeFile } from "@/components/cards/stroke-order";

/** null = gagal dimuat. Disimpan supaya kembali ke akar yang sama tidak mengunduh ulang. */
const known = new Map<string, string[]>();

export function useStrokes(chars: string[]): Record<string, string[] | null | undefined> {
  const key = chars.join("");
  const [loaded, setLoaded] = useState<Record<string, string[] | null>>({});
  useEffect(() => {
    let alive = true;
    for (const c of key) {
      const have = known.get(c);
      const get = have
        ? Promise.resolve(have)
        : fetch(strokeFile(c))
            .then((r) => (r.ok ? (r.json() as Promise<{ d: string[] }>) : Promise.reject(new Error(String(r.status)))))
            .then((j) => (known.set(c, j.d), j.d));
      get.catch(() => null).then((d) => alive && setLoaded((x) => ({ ...x, [c]: d })));
    }
    return () => {
      alive = false;
    };
  }, [key]);
  return loaded;
}

type Paint = (i: number) => string;
const INK: Paint = () => "#111";

export function StrokePaths({ paths, color = INK, width = 5, animate = false }: { paths: string[] | null | undefined; color?: Paint; width?: number; animate?: boolean }) {
  return paths?.map((d, i) => (
    <path
      key={i}
      d={d}
      className={animate ? "km-stroke is-drawn" : "km-stroke"}
      stroke={color(i)}
      strokeWidth={width}
      {...(animate && { pathLength: 1, style: { animationDelay: `${(0.15 + i * 0.4).toFixed(2)}s` } })}
    />
  ));
}

export function Guides() {
  return <path d="M54.5 0v109M0 54.5h109" stroke="#cf6a4a" strokeWidth={0.6} strokeDasharray="3 3" fill="none" />;
}

/** Goresan ditulis satu per satu. Ganti `key` untuk memutar ulang. */
export function AnimatedStrokes({ paths, label, color, grid = false }: { paths: string[] | null | undefined; label: string; color?: Paint; grid?: boolean }) {
  return (
    <svg viewBox="0 0 109 109" role="img" aria-label={label}>
      {grid && <Guides />}
      <StrokePaths paths={paths} color={color} animate />
    </svg>
  );
}

export type Point = [number, number];

/** Titik awal dan akhir satu goresan. */
export function strokeEnds(d: string): [Point, Point] {
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", d);
  const a = p.getPointAtLength(0);
  const b = p.getPointAtLength(p.getTotalLength());
  return [
    [a.x, a.y],
    [b.x, b.y],
  ];
}

/** Menilai goresan siswa dari titik awal dan akhirnya, cukup untuk membedakan urutan dan arah. */
export function judgeStroke(drawn: Point[], d: string): "right" | "reversed" | "wrong" {
  const [start, end] = strokeEnds(d);
  const near = (p: Point, q: Point, max: number) => Math.hypot(p[0] - q[0], p[1] - q[1]) < max;
  const [a, b] = [drawn[0], drawn[drawn.length - 1]];
  if (near(a, start, 20) && near(b, end, 24)) return "right";
  return near(a, end, 20) && near(b, start, 24) ? "reversed" : "wrong";
}
