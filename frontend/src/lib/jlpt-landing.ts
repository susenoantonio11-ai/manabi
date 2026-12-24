/**
 * Gambar dan video halaman Persiapan & Simulasi Ujian JLPT (docs/105). Pemandangan hero dari user, gambar kartu ilustrasi baru,
 * sumbernya dicatat di public/course/jlpt/NOTICE.md. Foto acuan pihak ketiga tidak pernah dimasukkan ke repo.
 */
const DIR = "/course/jlpt";

/** Video demo bawaan di hero. Akun official menggantinya di Kelola Video (docs/106), rasio paling pas 1920 x 819. */
export const JLPT_DEMO_VIDEO = `${DIR}/demo.mp4`;

export const JLPT_SCENE = {
  src: `${DIR}/scene-960.webp`,
  srcSet: `${DIR}/scene-960.webp 960w, ${DIR}/scene-1920.webp 1920w`,
  width: 1920,
  height: 819,
};

/** Urutan kartu dari termudah. Gambar: torii, pagoda musim dingin, kastil, momiji, pagoda senja. */
export const JLPT_LEVEL_ART = [5, 4, 3, 2, 1].map((level) => ({
  level,
  src: `${DIR}/n${level}-320.webp`,
  srcSet: `${DIR}/n${level}-320.webp 320w, ${DIR}/n${level}-640.webp 640w`,
}));

export const jlptLevelHref = (level: number) => `/course/jlpt/n${level}`;
/** "n5" -> 5, selain n1 sampai n5 -> null. */
export const parseJlptLevel = (slug: string) => (/^n[1-5]$/.test(slug) ? Number(slug[1]) : null);
