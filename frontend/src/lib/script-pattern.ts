/**
 * Pola naskah untuk subtitle dan sulih suara (docs/104). Setiap kalimat mendapat kode tetap, nomor dan bahasanya, supaya sistem tidak
 * menebak bahasa dari bunyinya. Kode bahasanya sama dengan services/spoken_script.py.
 */
import { plainText } from "@/lib/script-marks";

export type PatternLine = { code: string; lang: string; text: string; issue: "romaji" | "long" | "end" | null; word?: string };

const JA = /[ぁ-ゖァ-ヺ一-鿿々]/;
const LATIN = /[A-Za-zÀ-ɏ]{2,}/;
const LONGEST = 170;
/** Istilah Jepang yang sering ditulis dengan huruf Latin. Kata yang juga kata Indonesia tidak dimasukkan. */
const ROMAJI = /\b(?:desu|masu|masen|mashita|masu-kei|nai|nakatta|kudasai|naide|jisho|jishokei|teinei|doushi|meishi|keiyoushi|keiyōshi|futsuukei|futsukei|bunpou|arigatou|gozaimasu|konnichiwa)\b/i;
const KANA: Record<string, string> = Object.fromEntries(
  "あa いi うu えe おo かka きki くku けke こko さsa しshi すsu せse そso たta ちchi つtsu てte とto なna にni ぬnu ねne のno はha ひhi ふfu へhe ほho まma みmi むmu めme もmo やya ゆyu よyo らra りri るru れre ろro わwa をo んn がga ぎgi ぐgu げge ごgo ざza じji ずzu ぜze ぞzo だda ぢji づzu でde どdo ばba びbi ぶbu べbe ぼbo ぱpa ぴpi ぷpu ぺpe ぽpo"
    .split(" ")
    .map((x) => [x[0], x.slice(1)]),
);

/** Bunyi pola dalam huruf Latin, mis. ようにする menjadi younisuru. Kosong bila polanya memuat kanji atau terlalu pendek untuk dikenali. */
function romaji(title: string): string {
  const kana = title.replace(/[～~\s]/g, "");
  const out = [...kana].map((c) => KANA[c]);
  return out.length > 2 && out.every(Boolean) ? out.join("") : "";
}

export const langOf = (text: string, lang: string) => (!JA.test(text) ? lang : LATIN.test(text) && lang !== "ja" ? `${lang}+ja` : "ja");

export function scriptPattern(parts: string[], lang: string, title: string): PatternLine[] {
  const pattern = romaji(title);
  const out: PatternLine[] = [];
  for (const part of parts)
    for (const row of part.split("\n"))
      for (const raw of plainText(row).match(/[^。！？.!?]+[。！？.!?]*[」』"”]?\s*/g) ?? []) {
        const text = raw.trim();
        if (!/[\p{L}\p{N}]/u.test(text)) continue;
        const code = langOf(text, lang);
        const word = code === "ja" ? undefined : (text.match(ROMAJI)?.[0] ?? (pattern && text.toLowerCase().replace(/[^a-z]/g, "").includes(pattern) ? title : undefined));
        const issue = word ? "romaji" : text.length > LONGEST ? "long" : /[。！？.!?][」』"”]?$/.test(text) ? null : "end";
        out.push({ code: `${String(out.length + 1).padStart(2, "0")} ${code.toUpperCase()}`, lang: code, text, issue, word });
      }
  return out;
}
