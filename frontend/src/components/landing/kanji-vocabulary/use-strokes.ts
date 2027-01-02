import { useMemo, useRef } from "react";
import { useShow } from "../promo-clock";
import { strokesOf } from "./kv-data";

const START = 0.5;
const GAP = 0.16;

/** Detik mulai dan lama setiap goresan: goresan panjang ditulis lebih lama, yang berikutnya mulai setelah yang ini selesai. */
function timesOf(c: string) {
  const { len } = strokesOf(c);
  const all = len.map((l, i) => ({ at: len.slice(0, i).reduce((t, x) => t + 0.22 + x / 150 + GAP, START), dur: 0.22 + l / 150 }));
  const last = all[all.length - 1];
  return { all, end: last.at + last.dur };
}

/** Kanji ditulis goresan demi goresan di dalam box (user 2027-01-02 07:09 WIB: goresannya harus hidup). hold = lama ditahan setelah selesai. */
export function useStrokes(c: string, { hold, count, loop }: { hold: number; count: (x: number, n: number) => string; loop?: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const times = useMemo(() => timesOf(c), [c]);
  const draw = (t: number) => {
    const root = box.current;
    if (!root) return;
    const ink = root.querySelectorAll<SVGPathElement>(".is-ink");
    const nums = root.querySelectorAll<SVGTextElement>("text");
    const pen = root.querySelector<SVGCircleElement>(".is-pen");
    let tip: DOMPoint | null = null;
    let done = 0;
    times.all.forEach(({ at, dur }, i) => {
      const path = ink[i];
      if (!path) return;
      const x = Math.min(1, Math.max(0, (t - at) / dur));
      const f = x * x * (3 - 2 * x);
      if (t >= at) done = i + 1;
      path.style.strokeDashoffset = String(1 - f);
      path.style.opacity = f ? "1" : "0";
      if (nums[i]) nums[i].style.opacity = t >= at ? "1" : "0";
      if (f > 0 && f < 1) tip = path.getPointAtLength(path.getTotalLength() * f);
    });
    if (pen) {
      pen.style.opacity = tip ? "1" : "0";
      if (tip) pen.setAttribute("transform", `translate(${(tip as DOMPoint).x} ${(tip as DOMPoint).y})`);
    }
    const label = root.querySelector(".kv-count");
    const text = count(Math.max(1, done), times.all.length);
    if (label && label.textContent !== text) label.textContent = text;
  };
  const show = useShow(box, { draw, length: times.end + hold, still: times.end, loop });
  return { box, ...show };
}
