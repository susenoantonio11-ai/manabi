import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Identitas resmi MANABI (satu-satunya komponen logo di aplikasi).
 * - Emblem: Daun MANABI, daun putih yang tumbuh dari buku terbuka di kotak merah
 *   (public/brand/manabi-daun.svg), pilihan user 2026-12-25, makna dan aturannya di docs/108.
 * Wordmark dan tagline ditelusuri dari gambar user 2026-12-23 (docs/74):
 * - Wordmark: MANABI hitam (public/brand/manabi-wordmark.svg, dipakai sebagai mask supaya warnanya ikut tema).
 * - Tagline: hanya bahasa Jepang, diapit dua garis merah.
 * Lockup lengkap satu berkas: public/brand/manabi-primary-logo.svg. Ukuran hanya dari --mnb-mark (globals.css).
 */
export const MANABI_MARK_SRC = "/brand/manabi-daun.svg";
/** Dua bagian tagline: satu baris di layar lebar, dua baris di ponsel supaya terbaca (user 2026-12-25). */
const TAGLINE_LINES = ["日本語のその先へ、", "もっと広い世界へ。"] as const;
export const MANABI_TAGLINE = TAGLINE_LINES.join("");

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

export function ManabiLogo({
  size = "md",
  tagline = true,
  href,
  label = `MANABI. ${MANABI_TAGLINE}`,
  className,
  testId = "manabi-logo",
}: {
  size?: LogoSize;
  /** false = lockup ringkas (emblem, garis, MANABI) tanpa tagline. */
  tagline?: boolean;
  /** Bila diisi, logo menjadi tautan. */
  href?: string;
  label?: string;
  className?: string;
  testId?: string;
}) {
  const body = (
    <>
      <ManabiMark testId={`${testId}-mark`} />
      <span className="manabi-logo-divider" aria-hidden />
      <span className="manabi-logo-copy" aria-hidden>
        <span className="manabi-logo-name" />
        {tagline && (
          <span className="manabi-logo-tagline" lang="ja" data-testid={`${testId}-tagline`}>
            <span className="manabi-logo-tagline-text">
              {TAGLINE_LINES.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </span>
          </span>
        )}
      </span>
    </>
  );
  const cls = cn("manabi-logo", `manabi-logo-${size}`, className);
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
