"use client";

/**
 * Figur マナビ先生 di papan Explainer (gambar user 2026-12-22, docs/64). Badan, kepala, dan tangan DIAM. Hanya mulut
 * yang bergerak mengikuti --mouth (0..1) dari suara yang diputar (lib/sensei-voice.ts).
 *
 * Mulut = beberapa bingkai dari gambar yang sama (docs/design/sensei-presenter/build_assets.py), dari tertutup sampai
 * terbuka. Bingkai ke-i muncul saat --mouth mencapai porsinya, jadi perpindahannya halus tanpa JavaScript per frame.
 */
import type { CSSProperties, Ref } from "react";
import { MANABI_SENSEI_PRESENTER as S } from "@/lib/brand-assets";

export function SenseiPresenter({ ref }: { ref?: Ref<HTMLSpanElement> }) {
  const m = S.mouth;
  const box = {
    left: `${(m.x / S.width) * 100}%`,
    top: `${(m.y / S.height) * 100}%`,
    width: `${(m.width / S.width) * 100}%`,
    height: `${(m.height / S.height) * 100}%`,
    backgroundImage: `url(${m.src})`,
    backgroundSize: `100% ${m.frames * 100}%`,
  };
  return (
    <span className="exp-sensei" ref={ref} data-testid="explainer-sensei">
      {/* eslint-disable-next-line @next/next/no-img-element -- aset statis /public dengan srcset native + setengah eksplisit */}
      <img src={S.half} srcSet={`${S.half} ${S.halfWidth}w, ${S.src} ${S.width}w`} sizes="(max-width: 760px) 11rem, 24rem" width={S.width} height={S.height} alt="マナビ先生" decoding="async" />
      {Array.from({ length: m.frames }, (_, i) => (
        <i key={i} aria-hidden style={{ ...box, backgroundPositionY: `${(i / (m.frames - 1)) * 100}%`, "--from": i ? i - 1 : -1, "--steps": m.frames - 1 } as CSSProperties} />
      ))}
    </span>
  );
}
