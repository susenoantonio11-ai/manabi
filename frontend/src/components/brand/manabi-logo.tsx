import Link from "next/link";
import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Identitas resmi MANABI (satu-satunya komponen logo di aplikasi). Paket Premium Brand Assets (20 Des 2026,
 * docs/design/premium-brand-assets):
 * - Emblem: lambang resmi kotak merah dengan daun momiji putih dan 学び (public/brand/manabi-mark.svg).
 *   Dipakai sebagai aset, tidak digambar ulang dengan CSS.
 * - Wordmark: MANABI kapital, serif Baskerville tebal (Libre Baskerville 700, var --font-brand), navy #142943, mirip gambar acuan antonio
 *   "Manabi Logo with Mount Fuji Accents" (docs/design/premium-brand-assets/reference-lockup.jpg).
 * - Lockup lengkap (login/brand/landing): emblem | garis | MANABI + garis aksen merah, lalu tagline Inggris dan Jepang.
 * - Lockup ringkas (header aplikasi, sidebar): emblem + MANABI tanpa dekorasi.
 * Lockup vektor siap pakai: public/brand/manabi-primary-logo.svg. Teks tetap gelap, merah hanya aksen non-teks.
 */
export const MANABI_MARK_SRC = "/brand/manabi-mark.svg";
export const MANABI_PRIMARY_LOGO_SRC = "/brand/manabi-primary-logo.svg";
export const MANABI_TAGLINE = "Beyond Japanese, Beyond Boundaries.";
export const MANABI_TAGLINE_JA = "日本語のその先へ、もっと広い世界へ。";

type LogoSize = "sm" | "md" | "lg";

export function ManabiMark({ className, title, testId }: { className?: string; title?: string; testId?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- SVG statis kecil, tidak perlu optimasi next/image
    <img
      src={MANABI_MARK_SRC}
      alt={title ?? ""}
      aria-hidden={title ? undefined : true}
      width={100}
      height={100}
      decoding="async"
      data-testid={testId}
      className={cn("manabi-logo-mark", className)}
    />
  );
}

/** Garis aksen merah melengkung di bawah wordmark (dekorasi, bukan teks). */
export function WordmarkAccent({ className = "manabi-logo-accent" }: { className?: string } = {}) {
  const gid = `mnb-accent-${useId().replace(/:/g, "")}`;
  return (
    <svg className={className} viewBox="0 0 900 40" preserveAspectRatio="none" aria-hidden focusable="false">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#A80F1C" />
          <stop offset="0.5" stopColor="#D71928" />
          <stop offset="1" stopColor="#A80F1C" />
        </linearGradient>
      </defs>
      <path d="M10 4 C300 40 600 40 890 4 C600 22 300 22 10 4 Z" fill={`url(#${gid})`} />
    </svg>
  );
}

export function ManabiLogo({
  size = "md",
  tagline = true,
  href,
  label = "MANABI. Beyond Japanese, Beyond Boundaries.",
  className,
  testId = "manabi-logo",
}: {
  size?: LogoSize;
  /** Lockup lengkap dengan garis aksen dan dua tagline. false = lockup ringkas (emblem + MANABI). */
  tagline?: boolean;
  /** Bila diisi, logo menjadi tautan (mis. ke /dashboard). */
  href?: string;
  label?: string;
  className?: string;
  testId?: string;
}) {
  const body = (
    <>
      <span className="manabi-logo-row">
        <ManabiMark testId={`${testId}-mark`} />
        <span className="manabi-logo-divider" aria-hidden />
        <span className="manabi-logo-copy" aria-hidden>
          <span className="manabi-logo-name">MANABI</span>
          {tagline && <WordmarkAccent />}
        </span>
      </span>
      {tagline && (
        <span className="manabi-logo-taglines" aria-hidden data-testid={`${testId}-tagline`}>
          <span className="manabi-logo-tagline">{MANABI_TAGLINE}</span>
          <span className="manabi-logo-tagline-ja" lang="ja">
            {MANABI_TAGLINE_JA}
          </span>
        </span>
      )}
    </>
  );
  const cls = cn("manabi-logo", `manabi-logo-${size}`, tagline ? "manabi-logo-full" : "manabi-logo-compact", className);
  if (href) {
    return (
      <Link href={href} className={cls} aria-label={label} data-testid={testId}>
        {body}
      </Link>
    );
  }
  return (
    <span role="img" className={cls} aria-label={label} data-testid={testId}>
      {body}
    </span>
  );
}
