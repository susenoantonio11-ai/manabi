/**
 * Gambar kartu Dokkai (読解). Sumber: grid aset dari user (2026-12-20, "Japanese Study and Culture Asset Grid"),
 * dipotong per ubin TANPA diperbesar: file @2x = resolusi asli ubin (±346 px), file 1x = setengahnya.
 * Supaya tidak blur di HP, gambar hanya ditampilkan pada lebar CSS <= setengah lebar asli (srcset 1x/2x
 * dipilih browser sesuai kepadatan layar). Tidak ada sakura: hanya momiji, kota, kereta, makanan, perpustakaan.
 */
export const DOKKAI_IMAGES = {
  newspaper: { w: 347, h: 353 },
  "reading-sheet": { w: 345, h: 353 },
  "jlpt-books": { w: 346, h: 207 },
  shinkansen: { w: 346, h: 207 },
  sushi: { w: 345, h: 207 },
  library: { w: 347, h: 208 },
  "fuji-pagoda": { w: 346, h: 207 },
  "kyoto-street": { w: 345, h: 207 },
} as const;
export type DokkaiImageName = keyof typeof DOKKAI_IMAGES;

/** Gambar thumbnail bacaan, bergiliran agar kartu tidak seragam. Dekoratif (alt kosong). */
export const DOKKAI_THUMBS: DokkaiImageName[] = [
  "library",
  "shinkansen",
  "kyoto-street",
  "sushi",
  "fuji-pagoda",
  "jlpt-books",
];

export function DokkaiImg({
  name,
  className,
  alt = "",
  priority = false,
}: {
  name: DokkaiImageName;
  className?: string;
  alt?: string;
  priority?: boolean;
}) {
  const d = DOKKAI_IMAGES[name];
  const half = Math.round(d.w / 2);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- aset statis /public dengan srcset 1x/2x eksplisit
    <img
      src={`/dokkai/${name}@2x.webp`}
      srcSet={`/dokkai/${name}.webp ${half}w, /dokkai/${name}@2x.webp ${d.w}w`}
      sizes={`(max-width: 640px) ${Math.round(half * 0.67)}px, ${half}px`}
      width={d.w}
      height={d.h}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      className={className}
      draggable={false}
    />
  );
}
