/**
 * Banner pemandangan TETAP MANABI (keputusan user 2026-12-20, docs/47): judul halaman di kiri, setengah kanan
 * berisi gedung sekolah 学び日本語学校 dengan pohon momiji (bukan sakura). Aset resmi dari user (2026-12-20):
 * public/portal/campus-autumn-school.webp ("Autumn at Manabi Japanese School"). Gambar naik sampai tepi atas layar
 * di belakang header (header transparan), bagian kanan dengan gedung sekolah selalu terlihat. Jangan menggambar ulang. Dipakai semua halaman Course/kelas lewat app-shell.
 * Semua teks hitam (aturan proyek). Tata letak simetris: tinggi tetap, teks rata kiri pada padding konten.
 */
export const SCENE_BANNER_IMAGE = "/portal/campus-autumn-school.webp";

export function SceneBanner({
  eyebrow,
  title,
  titleJa,
  subtitle,
  note,
  alt,
}: {
  eyebrow: string;
  title: string;
  titleJa?: string;
  subtitle?: string;
  note?: string;
  alt: string;
}) {
  return (
    <div className="mnb-scene" data-testid="campus-banner">
      <div className="mnb-scene__art" role="img" aria-label={alt} />
      <div className="mnb-scene__copy">
        <p className="mnb-scene__eyebrow">{eyebrow}</p>
        <h1>
          {title}
          {titleJa && (
            <span lang="ja" className="mnb-scene__ja">
              {titleJa}
            </span>
          )}
        </h1>
        {subtitle && <p className="mnb-scene__subtitle">{subtitle}</p>}
        {note && <p className="mnb-scene__note">{note}</p>}
      </div>
    </div>
  );
}
