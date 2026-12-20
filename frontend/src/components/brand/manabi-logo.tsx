import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Identitas resmi MANABI (satu-satunya komponen logo di aplikasi).
 * - Lambang (sejak 20 Des 2026, dipilih antonio dari MANABI_Student_Portal_Complete_Design_Kit): daun momiji
 *   merah dengan 学び dan karangan padi emas, latar transparan (public/brand/manabi-emblem.webp).
 *   Lambang lama (kotak merah, public/brand/manabi-mark.svg) tidak dipakai lagi.
 * - Wordmark hanya "MANABI". Tagline 学び続ける、成長する hanya tampil bila diminta (tagline={true}).
 * Ukuran diatur token --mnb-* di .manabi-logo (globals.css), varian sm/md/lg, dan responsif.
 */
export const MANABI_MARK_SRC = "/brand/manabi-emblem.webp";
export const MANABI_TAGLINE = "学び続ける、成長する";

type LogoSize = "sm" | "md" | "lg";

export function ManabiMark({ className, title, testId }: { className?: string; title?: string; testId?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- SVG statis kecil, tidak perlu optimasi next/image
    <img
      src={MANABI_MARK_SRC}
      alt={title ?? ""}
      aria-hidden={title ? undefined : true}
      width={350}
      height={300}
      decoding="async"
      data-testid={testId}
      className={cn("manabi-logo-mark", className)}
    />
  );
}

export function ManabiLogo({
  size = "md",
  tagline = false,
  href,
  label = "MANABI",
  className,
  testId = "manabi-logo",
}: {
  size?: LogoSize;
  tagline?: boolean;
  /** Bila diisi, logo menjadi tautan (mis. ke /dashboard). */
  href?: string;
  label?: string;
  className?: string;
  testId?: string;
}) {
  const body = (
    <>
      <ManabiMark testId={`${testId}-mark`} />
      {tagline && <span className="manabi-logo-divider" aria-hidden />}
      <span className="manabi-logo-copy" aria-hidden>
        <span className="manabi-logo-name">MANABI</span>
        {tagline && (
          <span lang="ja" className="manabi-logo-tagline" data-testid={`${testId}-tagline`}>
            {MANABI_TAGLINE}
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
