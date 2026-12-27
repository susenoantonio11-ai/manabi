import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (n) => JSON.parse(readFileSync(new URL(`../src/content/${n}.json`, import.meta.url), "utf8"));
test("jalur Introduce to Japanese punya 101 pelajaran dan setiap hurufnya punya goresan", () => {
  const { lessons } = read("intro");
  const strokes = read("strokes");
  assert.equal(lessons.length, 101);
  assert.equal(new Set(lessons.map((l) => l.id)).size, 101);
  for (const l of lessons.filter((x) => x.kind === "letters")) for (const { kana } of l.rows.flat()) for (const c of kana) assert.ok(strokes[c]?.length, `${l.id} ${c}`);
});
test("isi buku tidak ikut di aplikasi", () => {
  for (const l of read("intro").lessons.filter((x) => x.kind === "day")) assert.deepEqual(Object.keys(l).filter((k) => !["kind", "id", "number", "day", "title", "sign"].includes(k)), []);
});
