/** Kunci satu pelajaran di server: catatan, pembahasan, dan soal ujiannya. Sama dengan kunci di web. */
import INTRO from "@/content/intro.json";
import type { LineId } from "@/lesson/lines";
import type { Lesson } from "@/lesson/model";

/** Kunci yang sama dengan daftar pelajaran di lesson/lines.ts. */
export const keyOf = (line: LineId, id: string) =>
  line === "vocabulary" ? `lesson:vocab-${id.replace(/\.(\d+)$/, "-$1")}` : line === "kanji" ? `lesson:kanji-${id.replace(".", "-")}` : line === "grammar" ? `grammar:${id}` : `lesson:${line}-${id}`;

export function explainKeys(line: LineId, id: string, lesson: Lesson): string[] {
  if (line === "kanji") return lesson.items.map((x) => `kanji:${x.ja}`).slice(0, 20);
  if (line === "vocabulary") return lesson.cards.map((c) => c.id).filter((x) => /^vocab:[0-9a-f-]{36}$/.test(x)).slice(0, 20);
  const was = line === "intro" ? (INTRO.lessons as { id: string; was?: string }[]).find((l) => l.id === id)?.was : undefined;
  return [keyOf(line, id), ...(was ? [`lesson:intro-${was}`] : [])];
}

export type Scope = { kind: string; material: string; grammar_id?: string; keys?: string[]; lines?: string[] };
/** Cakupan soal JLPT dan JFT untuk materi ini saja. Introduce to Japanese tidak punya soal ujian, sama dengan di web. */
export function scopeOf(line: LineId, id: string, lesson: Lesson): Scope | null {
  const words = lesson.items.map((x) => x.ja.slice(0, 64)).slice(0, 40);
  const lines = lesson.scene.map((x) => x.ja.slice(0, 400)).slice(0, 60);
  if (line === "grammar") return { kind: "grammar", material: `grammar:${id}`, grammar_id: id };
  if (line === "kanji") return { kind: "kanji", material: `kanji:m${id.replace(".", "-")}`, keys: words };
  if (line === "vocabulary") return { kind: "vocabulary", material: `vocabulary:${id.replace(/\.(\d+)$/, "-$1")}`, keys: words };
  if (line === "reading") return { kind: "reading", material: `reading:${id}`, keys: words, lines };
  if (line === "choukai") return { kind: "listening", material: `listening:talk-${id}`, keys: [], lines };
  return null;
}
