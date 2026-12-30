"use client";

/**
 * Naskah audio dan bacaan dengan hiragana di atas kanjinya (docs/210). Bacaannya dari pembaca server yang sama dengan Ruang Belajar
 * (SudachiPy, tanpa AI), jadi teks yang belum punya furigana tersimpan tetap mendapatkannya. Server mati = teksnya tetap terbaca.
 */
import { useEffect, useState } from "react";
import { FuriganaText } from "@/components/questions/japanese-text";
import { hasKanji, readText, type Token } from "./study-data";

type Out = Awaited<ReturnType<typeof readText>>;

/** Token berfurigana untuk beberapa teks dalam satu permintaan, urutannya sama. null = belum ada atau dimatikan. */
export function useRuby(parts: string[], on = true): Token[][] | null {
  const lines = parts.map((x) => x.replace(/\r\n/g, "\n").split("\n"));
  const text = lines.flat().join("\n");
  const [got, setGot] = useState<{ text: string; out: Out } | null>(null);
  const need = on && hasKanji(text);
  useEffect(() => {
    if (!need) return;
    let alive = true;
    readText(text)
      .then((out) => alive && setGot({ text, out }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [need, text]);
  if (!need || got?.text !== text) return null;
  return lines.map((rows, n) => {
    const from = lines.slice(0, n).reduce((sum, x) => sum + x.length, 0);
    return rows.flatMap((_, i) => [...(i ? [{ s: "\n" }] : []), ...got.out.sentences.filter((x) => x.para === from + i).flatMap((x) => x.tokens)]);
  });
}

/** Isi <p> atau <div> yang menjaga ganti baris (white-space: pre-line). */
export function ScriptText({ text, on = true }: { text: string; on?: boolean }) {
  const ruby = useRuby([text], on)?.[0];
  return ruby ? <FuriganaText tokens={ruby} inline /> : <>{text}</>;
}

/** Naskah yang tertulis di akhir penjelasan, sesudah baris "Naskah audio:". Rumusnya sama dengan services/audio_script.py. */
export function splitScript(why: string | null | undefined): { why: string; script: string } {
  const text = (why ?? "").replace(/\r\n/g, "\n");
  const m = /(?:^|\n)[ \t]*Naskah audio[ \t]*[:：][ \t]*(?:\n|$)/.exec(text);
  const script = m ? text.slice(m.index + m[0].length).trim() : "";
  return m && script ? { why: text.slice(0, m.index).trim(), script } : { why: text, script: "" };
}
