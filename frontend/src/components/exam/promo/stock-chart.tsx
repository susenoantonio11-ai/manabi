"use client";

/** Grafik pertumbuhan bank soal 30 hari (docs/158). Digambar pada lebar aslinya, jadi tulisannya sama besar di semua layar. */
import { useEffect, useRef, useState } from "react";

const TOP = 14, BOTTOM = 26, DAY = 86_400_000;

function scale(low: number, high: number) {
  const raw = Math.max(high - low, 3) / 3;
  const ten = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 5, 10].map((x) => x * ten).find((x) => x >= raw)!);
  const from = Math.floor(low / step) * step;
  const to = Math.max(from + step, Math.ceil(high / step) * step);
  return { from, to, ticks: Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step) };
}

export function StockChart({ values, at, label, today, number, tag }: { values: number[]; at: Date; label: string; today: string; number: Intl.NumberFormat; tag: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const seen = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    seen.observe(box.current!);
    return () => seen.disconnect();
  }, []);

  const height = width < 400 ? 150 : 190;
  const last = values.length - 1;
  const { from, to, ticks } = scale(Math.min(...values), Math.max(...values));
  // 8 px per angka cukup untuk tulisan 13 sampai 15 px
  const left = number.format(to).length * 8 + 10;
  const right = number.format(values[last]).length * 9 + 16;
  const x = (i: number) => left + ((width - left - right) * i) / last;
  const y = (v: number) => TOP + (height - TOP - BOTTOM) * (1 - (v - from) / (to - from));
  const line = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("");
  const day = new Intl.DateTimeFormat(tag, { day: "numeric", month: "short", timeZone: "Asia/Jakarta" });
  const date = (i: number) => (i === last ? today : day.format(at.getTime() - (last - i) * DAY));

  return (
    <div ref={box} className="exm-chart" style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={label}
          onPointerMove={(e) => {
            const at = ((e.clientX - e.currentTarget.getBoundingClientRect().left - left) / (width - left - right)) * last;
            setHover(Math.min(last, Math.max(0, Math.round(at))));
          }}
          onPointerLeave={() => setHover(null)}
        >
          <defs>
            <linearGradient id="exm-chart-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#26325c" stopOpacity="0.16" />
              <stop offset="1" stopColor="#26325c" stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((t) => (
            <g key={t}>
              <path d={`M${left} ${y(t)}H${width - right}`} stroke="#e4e7ee" />
              <text x={left - 8} y={y(t) + 4} textAnchor="end">
                {number.format(t)}
              </text>
            </g>
          ))}
          <path d={`${line}L${x(last)} ${height - BOTTOM}L${left} ${height - BOTTOM}Z`} fill="url(#exm-chart-fill)" />
          <path d={line} fill="none" stroke="#26325c" strokeWidth="2.4" strokeLinejoin="round" />
          {(width < 520 ? [0, 15, last] : [0, 10, 20, last]).map((i) => (
            <text key={i} x={x(i)} y={height - 5} textAnchor={i ? "middle" : "start"}>
              {date(i)}
            </text>
          ))}
          <circle className="exm-beat" cx={x(last)} cy={y(values[last])} r="6" fill="none" stroke="#26325c" strokeWidth="2" />
          <circle cx={x(last)} cy={y(values[last])} r="6" fill="#26325c" stroke="#fff" strokeWidth="2" />
          <text className="is-now" x={x(last) + 13} y={y(values[last]) + 5}>
            {number.format(values[last])}
          </text>
          {hover !== null && (
            <g>
              <path d={`M${x(hover)} ${TOP}V${height - BOTTOM}`} stroke="#10131c" strokeDasharray="3 3" />
              <circle cx={x(hover)} cy={y(values[hover])} r="5" fill="#fff" stroke="#26325c" strokeWidth="2.4" />
            </g>
          )}
        </svg>
      )}
      {hover !== null && (
        <p className="exm-tip" style={{ left: Math.min(Math.max(x(hover), 64), width - 64), top: y(values[hover]) }}>
          <b>{number.format(values[hover])}</b> {date(hover)}
        </p>
      )}
    </div>
  );
}
