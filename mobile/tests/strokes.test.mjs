import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { matches, trace } from "../src/lib/strokes.ts";

const S = JSON.parse(readFileSync(new URL("../src/content/strokes.json", import.meta.url), "utf8"));
test("setiap goresan kana cocok dengan jalurnya sendiri dan menolak arah terbalik", () => {
  for (const [kana, list] of Object.entries(S)) {
    for (const d of list) {
      const line = trace(d);
      assert.ok(line.length > 1 && line.every((p) => p.every((n) => Number.isFinite(n) && n > -5 && n < 114)), kana);
      assert.ok(matches(d, line), kana);
    }
  }
  const yoko = trace(S["あ"][0]);
  assert.equal(matches(S["あ"][0], [...yoko].reverse()), false);
});
test("goresan yang bergeser jauh atau terlalu pendek ditolak", () => {
  const d = S["し"][0];
  assert.equal(matches(d, trace(d).map(([x, y]) => [x + 40, y])), false);
  assert.equal(matches(d, [[10, 10], [11, 11]]), false);
});
