/** Enam kelas MANABI, urutannya sama dengan panel Jelajahi. Dipakai pemilih kelas di halaman depan dan panel kategori di ruang. */
export const ROOM_CLASSES = [
  { id: "intro", tile: "あ", name: "Introduce to Japanese", href: "/course/introduce-to-japanese/class" },
  { id: "vocabulary", tile: "語", name: "Vocabulary", href: "/vocabulary/learn" },
  { id: "kanji", tile: "漢", name: "Kanji", href: "/kanji/learn" },
  { id: "grammar", tile: "文", name: "Grammar", href: "/grammar/learn" },
  { id: "reading", tile: "読", name: "Reading", href: "/practice/reading/class" },
  { id: "choukai", tile: "話", name: "Daily Conversation", href: "/practice/choukai/learning/class" },
] as const;

/** Level di panel kategori. Hanya level yang benar-benar punya materi. */
export type ClassLevels = {
  current: number | null;
  /** undefined = masih dimuat, jadi baru level yang sedang dibuka yang tampil. */
  available: number[] | undefined;
  onPick: (level: number) => void;
  /** Awalan data-testid, mis. "grammar-level". */
  testId: string;
  /** Kelas yang sama di program JFT. */
  jft?: string;
};

export type RoomCategory = {
  /** null = kelas di luar keenam kelas ini (mis. Materi dari Sensei). */
  current: string | null;
  jft: boolean;
  tile: string;
  name: string;
  levels: ClassLevels | null;
};

/** Kelas yang sedang dibuka menurut ClassDashboardData.course, mis. "grammar" atau "jft-kanji". */
export function roomCategory(course: string, other: { tile: string; name: string }, levels: ClassLevels | null): RoomCategory {
  const jft = course.startsWith("jft-");
  const id = jft ? course.slice(4) : course;
  const here = ROOM_CLASSES.find((c) => c.id === id);
  return { current: here?.id ?? null, jft, tile: here?.tile ?? other.tile, name: here?.name ?? other.name, levels };
}
