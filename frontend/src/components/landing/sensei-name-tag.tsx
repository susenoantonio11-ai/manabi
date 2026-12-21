import { MANABI_SENSEI } from "@/lib/brand-assets";

/**
 * マナビ先生 (ikon resmi robot memegang buku MANABI, MANABI_SENSEI.full) yang dikalungi name tag.
 * Aturan user 2026-12-21: maskot tidak digambar ulang. Gambar asli dipakai utuh (SVG <image>, ukuran asli
 * 309x455 sebagai viewBox), lalu tali dan kartu nama digambar sebagai vektor di atasnya. Bagian buku dan
 * tangan dirender sekali lagi di atas tali (clip-path) supaya tali tampak lewat di belakang buku.
 * Tampil maksimal setengah lebar piksel aslinya (rule 15: tajam di HP).
 */
const W = MANABI_SENSEI.fullWidth;
const H = MANABI_SENSEI.fullHeight;
// Area buku + tangan pada gambar asli (koordinat piksel asli).
const BOOK = "56,236 100,224 150,240 190,233 218,224 222,350 196,356 178,362 172,384 96,386 54,340";

export function SenseiWithNameTag({ className, label = "マナビ先生", ariaLabel = "マナビ先生" }: { className?: string; label?: string; ariaLabel?: string }) {
  return (
    <svg
      className={className}
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={ariaLabel}
      data-testid="lp-sensei-nametag"
    >
      <defs>
        <clipPath id="lp-sensei-book">
          <polygon points={BOOK} />
        </clipPath>
      </defs>
      <image href={MANABI_SENSEI.full} width={W} height={H} />
      {/* Tali name tag: dari kerah ke penjepit kartu, lewat di belakang buku */}
      <g fill="none" strokeLinecap="round">
        <path d="M149 206 L180 396" stroke="#a80f1c" strokeWidth="4.5" />
        <path d="M193 204 L184 396" stroke="#a80f1c" strokeWidth="4.5" />
        <path d="M149 206 L180 396 M193 204 L184 396" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1.2" />
      </g>
      <image href={MANABI_SENSEI.full} width={W} height={H} clipPath="url(#lp-sensei-book)" />
      {/* Kartu nama */}
      <g>
        <rect x="171" y="388" width="22" height="14" rx="3" fill="#c9a24a" stroke="#7a5a17" strokeWidth="1.2" />
        <rect x="118" y="398" width="128" height="52" rx="8" fill="#ffffff" stroke="#1f1f1f" strokeWidth="2" />
        <path d="M118 406 a8 8 0 0 1 8 -8 h112 a8 8 0 0 1 8 8 v4 h-128 z" fill="#c71925" />
        <rect x="174" y="401" width="16" height="4" rx="2" fill="#ffffff" />
        <text
          x="182"
          y="438"
          textAnchor="middle"
          fontSize="22"
          fontWeight="700"
          fill="#111111"
          fontFamily="var(--font-sans-jp), 'Noto Sans JP', 'Hiragino Sans', sans-serif"
          lang="ja"
        >
          {label}
        </text>
      </g>
    </svg>
  );
}
