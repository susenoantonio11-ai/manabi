/**
 * Jalan pulang dari pelajaran ke halaman hasil ujian (docs/125) ke Ruang Belajar (docs/127), dan ke halaman Persiapan (docs/129).
 * Soal yang sedang dibuka ditulis di alamat hasil (?q= soal yang dibuka, ?why= alasan singkat di kartu), dan tautan pelajaran membawa
 * alamat itu di ?from=, jadi tombol Kembali dan tombol kembali browser sama-sama pulang ke soal yang tadi.
 */
export type Spot = "q" | "why";

const RESULT = /^\/(exam(\/(study|prep)\?[\w=&-]+)?|(practice|mock-exam)\/session\/[\w-]+(\?(q|why)=[\w-]+)?)$/;

type NavigationApi = { currentEntry: { index: number } | null; entries: () => { url: string | null }[] };

export const readSpot = (kind: Spot) => (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get(kind));

/** Catat soal yang sedang dibuka di alamat halaman, tanpa menambah riwayat browser. */
export function saveSpot(kind: Spot, id: string | null) {
  const url = new URL(window.location.href);
  url.searchParams.delete("q");
  url.searchParams.delete("why");
  if (id) url.searchParams.set(kind, id);
  if (url.href !== window.location.href) window.history.replaceState(null, "", url);
}

export const withReturn = (href: string, from: string) => `${href}${href.includes("?") ? "&" : "?"}from=${encodeURIComponent(from)}`;

/** Pulang ke halaman hasil bila pelajaran ini dibuka dari sana. false = bukan dari halaman hasil. */
export function returnToResult(replace: (href: string) => void): boolean {
  const from = new URLSearchParams(window.location.search).get("from");
  if (!from || !RESULT.test(from)) return false;
  // Mundur ke halaman yang sama di riwayat, supaya tombol kembali sesudahnya tidak berputar ke pelajaran lagi
  const nav = (window as unknown as { navigation?: NavigationApi }).navigation;
  const now = nav?.currentEntry?.index ?? 0;
  const at = nav?.entries().slice(0, now).findLastIndex((x) => x.url && new URL(x.url).pathname === from.split("?")[0]) ?? -1;
  if (at >= 0) window.history.go(at - now);
  else replace(from);
  return true;
}
