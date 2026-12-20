import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Identitas resmi MANABI (satu-satunya komponen logo di aplikasi).
 * - Lambang resmi (dipulihkan 20 Des 2026 atas permintaan antonio, menggantikan lambang daun + padi emas):
 *   kotak merah membulat dengan daun momiji putih dan 学び di tengah, public/brand/manabi-mark.svg.
 *   Jangan diganti dengan lambang lain atau digambar ulang.
 * - Logo horizontal: simbol, garis pemisah tipis, MANABI (serif) dan tagline 学び続ける、成長する.
 * Ukuran diatur token --mnb-* di .manabi-logo (globals.css), varian sm/md/lg, dan responsif.
 */
export const MANABI_MARK_SRC = "/brand/manabi-mark.svg";
export const MANABI_TAGLINE = "学び続ける、成長する";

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
  label = "MANABI, 学び続ける、成長する",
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
