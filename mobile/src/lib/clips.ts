/** Dari mana sebuah suara diambil. Semua pelajaran menunjuk suaranya dengan Clip, pemutarnya di sound.ts. */
import CLIPS from "@/content/clips.json";
import { raw } from "./api";
import { keep, kept } from "./files";
import { voiceAtom } from "./voice";

export type Clip = { from?: number; to?: number } & ({ kana: true } | { talk: string } | { book: string; version: string } | { tts: string } | { /** Suara lain dari server, disimpan dengan nama ini. */ file: string; name: string });

/* eslint-disable @typescript-eslint/no-require-imports -- Metro membaca berkas suara lewat require */
const KANA = require("../../../frontend/public/intro/suara.m4a") as number;
const TALK: Record<string, number> = {
  g0: require("../../../frontend/public/choukai/g0.mp3"),
  g1: require("../../../frontend/public/choukai/g1.mp3"),
  g2: require("../../../frontend/public/choukai/g2.mp3"),
  g3: require("../../../frontend/public/choukai/g3.mp3"),
  g4: require("../../../frontend/public/choukai/g4.mp3"),
  c0: require("../../../frontend/public/choukai/c0.mp3"),
  c1: require("../../../frontend/public/choukai/c1.mp3"),
  c2: require("../../../frontend/public/choukai/c2.mp3"),
  c3: require("../../../frontend/public/choukai/c3.mp3"),
  c4: require("../../../frontend/public/choukai/c4.mp3"),
  c5: require("../../../frontend/public/choukai/c5.mp3"),
};
const AT = CLIPS as unknown as Record<string, [start: number, seconds: number]>;

/** Suara huruf (romaji) atau kata ("w:すし") bawaan. */
export const kanaClip = (id: string): Clip | null => (AT[id] ? { kana: true, from: AT[id][0], to: AT[id][0] + AT[id][1] } : null);
export const talkClip = (cut: { clip: string; from?: number; to?: number }): Clip => ({ talk: cut.clip, from: cut.from, to: cut.to });
/** Suara mesin server untuk kalimat Jepang. */
export const ttsClip = (text: string): Clip => ({ tts: text.slice(0, 300) });

const hash = (s: string) => {
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
};
const waiting = new Map<string, Promise<string>>();
function once(name: string, ask: () => Promise<Response>): Promise<string> {
  const old = kept(name);
  if (old) return Promise.resolve(old);
  let p = waiting.get(name);
  if (!p) {
    p = ask()
      .then((r) => keep(name, r))
      .finally(() => waiting.delete(name));
    waiting.set(name, p);
  }
  return p;
}
/** Nomor aset atau alamat berkas di ponsel. Yang dari server diunduh sekali. */
export async function source(c: Clip): Promise<number | string> {
  if ("kana" in c) return KANA;
  if ("talk" in c) return TALK[c.talk];
  if ("book" in c) return once(`buku-${c.version}-${c.book}.m4a`, () => raw(`/site/curriculum/${c.version}/audio/${c.book}`));
  if ("file" in c) return once(c.name, () => raw(c.file));
  const { who } = voiceAtom.get();
  return once(`tts2-${who === "male" ? "" : "p-"}${hash(c.tts)}.mp3`, () => raw("/study/tts", { method: "POST", body: { text: c.tts, voice: who, speed: 1, lang: "ja" } }));
}
