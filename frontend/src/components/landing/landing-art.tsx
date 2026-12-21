/**
 * Ornamen vektor ORISINAL untuk landing page (pagoda, ranting momiji, CTA, footer, avatar contoh). Gambar kartu
 * program memakai ilustrasi dari user (public/landing/*.webp), bukan potongan mockup dan bukan aset pihak lain. Semua SVG: tajam di semua layar, tanpa crop.
 * Daun momiji memakai simbol #lp-maple (MapleSymbol di landing-page.tsx). Tidak ada sakura (rule 8).
 */
import type { CSSProperties, ReactNode } from "react";

type ArtProps = { className?: string };

/** Daun momiji dari simbol bersama. */
export function M({ x, y, s, r = 0, c = "#d8402b" }: { x: number; y: number; s: number; r?: number; c?: string }) {
  return (
    <use
      href="#lp-maple"
      x={x - s / 2}
      y={y - s / 2}
      width={s}
      height={s}
      transform={r ? `rotate(${r} ${x} ${y})` : undefined}
      style={{ color: c } as CSSProperties}
    />
  );
}

function Svg({ vb, className, children, label }: { vb: string; className?: string; children: ReactNode; label?: string }) {
  return (
    <svg viewBox={vb} className={className} aria-hidden={label ? undefined : true} role={label ? "img" : undefined} aria-label={label} focusable="false">
      {children}
    </svg>
  );
}

/* ------------------------------------------------------------------ Program Unggulan */

function Pagoda({ x, y, s = 1, color = "#c2361f" }: { x: number; y: number; s?: number; color?: string }) {
  // 5 tingkat: badan makin kecil ke atas, atap lebar dengan ujung melengkung, puncak sorin.
  const tiers = [0, 1, 2, 3, 4];
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-24" y="-4" width="48" height="4" fill="#6b4a3a" />
      {tiers.map((i) => {
        const bw = 30 - i * 4;
        const top = -4 - (i + 1) * 17;
        const rw = bw + 22;
        return (
          <g key={i}>
            <rect x={-bw / 2} y={top + 4} width={bw} height="13" fill={color} />
            <rect x={-bw / 2 + 3} y={top + 8} width={Math.max(2, bw - 6)} height="2" fill="#f6d27a" opacity="0.7" />
            <path
              d={`M${-rw / 2} ${top + 2} Q${-rw / 2 + 4} ${top + 5} ${-bw / 2 - 2} ${top + 5} L${bw / 2 + 2} ${top + 5} Q${rw / 2 - 4} ${top + 5} ${rw / 2} ${top + 2} L${bw / 2 - 2} ${top - 3} L${-bw / 2 + 2} ${top - 3} Z`}
              fill="#3a2a2a"
            />
          </g>
        );
      })}
      <rect x="-1.2" y={-4 - 5 * 17 - 22} width="2.4" height="20" fill="#5a2a1a" />
      {[0, 1, 2, 3].map((k) => (
        <rect key={k} x="-3" y={-4 - 5 * 17 - 18 + k * 4} width="6" height="1.6" fill="#5a2a1a" />
      ))}
    </g>
  );
}

function Trees({ items }: { items: [number, number, number, string][] }) {
  return (
    <>
      {items.map(([x, y, r, c], i) => (
        <g key={i}>
          <rect x={x - 1.5} y={y} width="3" height={r * 0.9} fill="#6b4a3a" />
          <circle cx={x} cy={y} r={r} fill={c} />
          <circle cx={x - r * 0.5} cy={y + r * 0.2} r={r * 0.7} fill={c} opacity="0.9" />
          <circle cx={x + r * 0.55} cy={y + r * 0.15} r={r * 0.65} fill={c} opacity="0.85" />
        </g>
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ Simulasi + CTA + Footer */

export function PagodaWatercolor({ className }: ArtProps) {
  return (
    <Svg vb="0 0 160 200" className={className}>
      <g opacity="0.5">
        <Pagoda x={80} y={196} s={1.55} color="#e9846c" />
      </g>
      <M x={120} y={30} s={30} r={20} c="#e8572c" />
      <M x={140} y={46} s={18} r={-20} c="#f08a2c" />
    </Svg>
  );
}

export function PlantArt({ className }: ArtProps) {
  return (
    <Svg vb="0 0 60 90" className={className}>
      <path d="M16 64 L44 64 L40 88 L20 88 Z" fill="#f4f1ea" stroke="#ddd6c8" />
      {[[-30, 30], [-10, 22], [10, 24], [30, 30], [0, 16]].map(([r, l], i) => (
        <ellipse key={i} cx="30" cy={64 - l} rx="6" ry={l * 0.75} fill={i % 2 ? "#4f8f4a" : "#6aad5e"} transform={`rotate(${r} 30 64)`} />
      ))}
    </Svg>
  );
}

export function CupArt({ className }: ArtProps) {
  return (
    <Svg vb="0 0 60 44" className={className}>
      <ellipse cx="28" cy="40" rx="26" ry="4" fill="#e9e4da" />
      <path d="M10 12 L46 12 L42 38 L14 38 Z" fill="#fff" stroke="#e2ddd2" />
      <path d="M46 18 Q56 20 52 28 Q50 32 44 32" fill="none" stroke="#e2ddd2" strokeWidth="3" />
      <ellipse cx="28" cy="12" rx="18" ry="3.5" fill="#c9a36a" />
    </Svg>
  );
}

export function CtaScene({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 1200 360" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden focusable="false">
      <defs>
        <linearGradient id="lpa-cta" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fde7d6" />
          <stop offset="0.6" stopColor="#fff4ea" />
          <stop offset="1" stopColor="#fbe1cf" />
        </linearGradient>
        <linearGradient id="lpa-lake" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6d6c2" />
          <stop offset="1" stopColor="#eec3a8" />
        </linearGradient>
      </defs>
      <rect width="1200" height="360" fill="url(#lpa-cta)" />
      <path d="M420 250 L600 70 Q612 60 624 70 L820 250 Z" fill="#e6c3c3" opacity="0.7" />
      <path d="M560 110 L600 70 Q612 60 624 70 L668 112 L640 104 L612 118 L586 104 Z" fill="#fff" opacity="0.9" />
      <path d="M0 260 Q150 200 300 240 Q420 210 520 252 L520 300 L0 300 Z" fill="#e5b8a2" opacity="0.6" />
      <path d="M700 252 Q840 200 1000 236 Q1100 214 1200 240 L1200 300 L700 300 Z" fill="#e5b8a2" opacity="0.6" />
      <rect y="268" width="1200" height="92" fill="url(#lpa-lake)" />
      <Trees
        items={[
          [40, 236, 40, "#e8572c"],
          [110, 250, 30, "#f2a03a"],
          [170, 256, 22, "#d8402b"],
          [1000, 250, 26, "#f08a2c"],
          [1150, 236, 40, "#e8572c"],
          [1090, 254, 24, "#f2a03a"],
        ]}
      />
      <Pagoda x={1060} y={262} s={1.9} />
      <g opacity="0.35" transform="translate(0 540) scale(1 -1)">
        <Pagoda x={1060} y={262} s={1.9} />
      </g>
      <M x={40} y={40} s={70} r={-20} c="#d8402b" />
      <M x={110} y={26} s={50} r={15} c="#e8572c" />
      <M x={150} y={78} s={40} r={-35} c="#f08a2c" />
      <M x={70} y={110} s={44} r={30} c="#c93627" />
      <path d="M0 10 Q80 40 190 30" stroke="#6b3a2a" strokeWidth="5" fill="none" />
    </svg>
  );
}

export function FooterScene({ className }: ArtProps) {
  return (
    <Svg vb="0 0 1440 180" className={className}>
      <path d="M0 150 L160 90 L300 140 L460 80 L620 140 L760 100 L920 150 L1080 90 L1240 140 L1440 100 L1440 180 L0 180 Z" fill="#e7c9d6" opacity="0.5" />
      <path d="M0 170 Q240 130 480 160 Q760 120 1040 160 Q1260 136 1440 158 L1440 180 L0 180 Z" fill="#f0cfb8" opacity="0.7" />
      <g fill="#d8402b" opacity="0.9">
        <rect x="690" y="104" width="64" height="6" rx="1" />
        <rect x="694" y="118" width="56" height="4" />
        <rect x="700" y="110" width="6" height="62" />
        <rect x="738" y="110" width="6" height="62" />
      </g>
      <Pagoda x={1320} y={170} s={1.2} />
      <Trees items={[[30, 140, 26, "#f2a03a"], [80, 150, 18, "#e8572c"], [1250, 150, 20, "#f08a2c"], [1400, 146, 24, "#e8572c"]]} />
    </Svg>
  );
}

/** Ranting momiji dekoratif (sudut kartu / hero). */
export function MomijiBranch({ className, flip = false }: ArtProps & { flip?: boolean }) {
  return (
    <Svg vb="0 0 220 160" className={className}>
      <g transform={flip ? "translate(220 0) scale(-1 1)" : undefined}>
        <path d="M0 6 Q70 20 120 60 Q150 84 168 120" stroke="#6b3a2a" strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M60 22 Q70 50 64 78 M110 52 Q132 48 150 30" stroke="#6b3a2a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <M x={20} y={26} s={40} r={-15} c="#d8402b" />
        <M x={62} y={80} s={34} r={20} c="#e8572c" />
        <M x={92} y={40} s={30} r={-30} c="#f08a2c" />
        <M x={150} y={30} s={30} r={25} c="#c93627" />
        <M x={168} y={122} s={34} r={-10} c="#e8572c" />
        <M x={130} y={92} s={24} r={40} c="#f2a03a" />
        <M x={44} y={6} s={26} r={10} c="#e8572c" />
      </g>
    </Svg>
  );
}

/* ------------------------------------------------------------------ Avatar contoh testimoni */

export function AvatarArt({ variant, className }: ArtProps & { variant: 0 | 1 | 2 }) {
  const v = [
    { bg: "#f3e6da", hair: "#2b1d16", shirt: "#2a3b63", long: false, glasses: false },
    { bg: "#fbe9d6", hair: "#5a3420", shirt: "#e9b13a", long: true, glasses: false },
    { bg: "#e6edf7", hair: "#1b1b1b", shirt: "#3d63b6", long: false, glasses: true },
  ][variant];
  return (
    <Svg vb="0 0 80 80" className={className}>
      <circle cx="40" cy="40" r="40" fill={v.bg} />
      <path d="M14 80 Q16 58 40 56 Q64 58 66 80 Z" fill={v.shirt} />
      <rect x="35" y="46" width="10" height="12" fill="#f6d2b8" />
      <ellipse cx="40" cy="36" rx="15" ry="17" fill="#f6d2b8" />
      {v.long ? (
        <path d="M24 40 Q20 14 40 14 Q60 14 56 40 Q58 56 52 60 Q54 40 50 30 Q40 36 28 30 Q24 44 28 60 Q20 54 24 40 Z" fill={v.hair} />
      ) : (
        <path d="M25 34 Q24 16 40 16 Q56 16 55 34 Q52 26 44 24 Q36 30 28 26 Q26 30 25 34 Z" fill={v.hair} />
      )}
      {v.glasses && (
        <g fill="none" stroke="#1b1b1b" strokeWidth="1.8">
          <circle cx="34" cy="37" r="5" />
          <circle cx="46" cy="37" r="5" />
          <path d="M39 37 L41 37" />
        </g>
      )}
      <path d="M34 44 Q40 48 46 44" stroke="#b5473a" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </Svg>
  );
}

/* ------------------------------------------------------------------ Ikon media sosial (tanpa akun = tidak ditautkan) */

export function SocialIcons({ className }: ArtProps) {
  return (
    <div className={className} aria-label="Media sosial MANABI belum tersedia" role="group">
      <svg viewBox="0 0 24 24" aria-hidden><rect x="1" y="5" width="22" height="14" rx="4" fill="#e3242b" /><path d="M10 9 L15.5 12 L10 15 Z" fill="#fff" /></svg>
      <svg viewBox="0 0 24 24" aria-hidden><rect x="2" y="2" width="20" height="20" rx="6" fill="none" stroke="#e3242b" strokeWidth="2.4" /><circle cx="12" cy="12" r="4.4" fill="none" stroke="#e3242b" strokeWidth="2.4" /><circle cx="17.6" cy="6.4" r="1.4" fill="#e3242b" /></svg>
      <svg viewBox="0 0 24 24" aria-hidden><path d="M14 2 L14 15.5 A3.6 3.6 0 1 1 10.4 12 L10.4 8.4 A7.2 7.2 0 1 0 17.6 15.5 L17.6 8.6 Q19.8 10 22 10 L22 6.4 Q17.6 6 17.6 2 Z" fill="#e3242b" /></svg>
      <svg viewBox="0 0 24 24" aria-hidden><rect x="1" y="1" width="22" height="22" rx="4" fill="#e3242b" /><rect x="5" y="9.5" width="3" height="9" fill="#fff" /><circle cx="6.5" cy="6.3" r="1.8" fill="#fff" /><path d="M10.5 9.5 H13.4 V10.9 Q14.4 9.3 16.4 9.3 Q19.4 9.3 19.4 13 V18.5 H16.4 V13.6 Q16.4 12 15 12 Q13.5 12 13.5 13.8 V18.5 H10.5 Z" fill="#fff" /></svg>
    </div>
  );
}
