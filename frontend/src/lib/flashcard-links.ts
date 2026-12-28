import type { CardKind } from "./card-schemas";

/** Halaman flashcard per jenis kartu. Halaman hafalan gabungan yang lama sudah dihapus (docs/186). */
export const CARD_KINDS: CardKind[] = ["vocabulary", "kanji"];
export const FLASHCARD_HREF: Record<CardKind, string> = { vocabulary: "/vocabulary/flashcard", kanji: "/kanji/flashcard" };

const PACK_PARAM = "pack";
export const MATERIAL = "material";

/** Membuka Paket Materi terakhir di level kartunya, tempat kata yang baru ditandai tersimpan (docs/168). Tanpa level = 0. */
export const materialPackHref = ({ kind, jlpt_level }: { kind: CardKind; jlpt_level: number | null }) => `${FLASHCARD_HREF[kind]}?level=${jlpt_level ?? 0}&${PACK_PARAM}=${MATERIAL}`;
/** Level Paket Materi yang diminta alamat halaman ini. null = dibuka tanpa permintaan. */
export function askedLevel(): number | null {
  const query = new URLSearchParams(window.location.search);
  const level = Number(query.get("level"));
  return query.get(PACK_PARAM) === MATERIAL && level >= 0 && level <= 5 ? level : null;
}
