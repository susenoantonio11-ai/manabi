/** Teks Vocabulary Flashcard (docs/171). Yang tidak ditulis di sini sama dengan Kanji Flashcard. */
import { FLASHCARD_TEXT, type FlashText } from "@/components/kanji/flashcard/flashcard-text";
import type { AuthLocale } from "@/lib/i18n/auth-i18n";

/** Arah kartu: yang tampil lebih dulu tulisan Jepangnya, artinya, atau suaranya. */
export type Way = "ja" | "meaning" | "listen";
export const WAYS: Way[] = ["ja", "meaning", "listen"];

type VocabText = FlashText & {
  way: string;
  ways: Record<Way, string>;
  /** Contoh arti di gambar kecil pilihan arah. */
  sample: string;
  ask: Record<Way, string>;
  listening: string;
  hear: string;
  hearAgain: string;
  noVoice: string;
};
type Own = Omit<VocabText, keyof FlashText> & Partial<FlashText>;

const id = FLASHCARD_TEXT.id;
const en = FLASHCARD_TEXT.en;
const ja = FLASHCARD_TEXT.ja;

const OWN: Record<AuthLocale, Own> = {
  id: {
    title: ["Lihat, ucapkan,", "balik kartunya."],
    lead: "Satu kata, beberapa detik, dengan arti dalam bahasa pilihanmu. Yang kamu lupa muncul lagi sampai kamu ingat.",
    pack: { ...id.pack, materialNone: "Belum ada. Blok kata di materi lalu tekan Favorit, katanya langsung masuk ke {pack}.", official: "Daftar kosakata {level}", inside: "Isi {pack}, {n} kata" },
    stock: "{pack} berisi {total} kata, {n} di pilihan ini.",
    none: {
      due: "Tidak ada kata di {pack} yang perlu diulang hari ini. Pilih Belum pernah untuk kata baru.",
      new: "Semua kata di {pack} sudah pernah kamu pelajari. Pilih Semua untuk mengulangnya.",
      bookmark: "Belum ada kata di {pack} yang masuk favoritmu.",
      all: "Belum ada kartu di {pack}.",
    },
    often: {
      title: "Kata yang masih sering lupa",
      lead: "Lupa dua kali atau lebih. Tekan satu kartu untuk membuka pelajarannya di Kanji & Vocabulary Master Class.",
      none: "Belum ada. Kata yang kamu lupa dua kali atau lebih akan muncul di sini.",
    },
    due: { ...id.due, title: "{n} kata waktunya diulang" },
    open: "Tekan satu kartu untuk membuka pelajarannya di Kanji & Vocabulary Master Class.",
    way: "Arah kartu",
    ways: { ja: "Jepang ke arti", meaning: "Arti ke Jepang", listen: "Dengar ke arti" },
    sample: "film",
    ask: { ja: "Ucapkan bacaan dan artinya.", meaning: "Ucapkan kata Jepangnya.", listen: "Ucapkan artinya." },
    listening: "Dengarkan katanya.",
    hear: "Dengar",
    hearAgain: "Dengar lagi",
    noVoice: "Suaranya sedang tidak tersedia, jadi bacaannya ditulis.",
  },
  en: {
    title: ["Look, say it,", "flip the card."],
    lead: "One word, a few seconds, with the meaning in the language you choose. The ones you forget come back until you remember them.",
    pack: { ...en.pack, materialNone: "Nothing yet. Highlight a word in a lesson and press Favorite, and it goes straight into {pack}.", official: "{level} word list", inside: "Inside {pack}, {n} words" },
    stock: "{pack} has {total} words, {n} in this selection.",
    none: {
      due: "No words to review in {pack} today. Choose Never seen for new words.",
      new: "You have already studied every word in {pack}. Choose All to go over them again.",
      bookmark: "No favorite words in {pack} yet.",
      all: "No cards in {pack} yet.",
    },
    often: {
      title: "Words you still forget",
      lead: "Forgotten twice or more. Press a card to open its lesson in Kanji & Vocabulary Master Class.",
      none: "Nothing yet. Words you forget twice or more will appear here.",
    },
    due: { ...en.due, title: "Words due for review: {n}" },
    open: "Press a card to open its lesson in Kanji & Vocabulary Master Class.",
    way: "Card direction",
    ways: { ja: "Japanese to meaning", meaning: "Meaning to Japanese", listen: "Listen to meaning" },
    sample: "film",
    ask: { ja: "Say the reading and the meaning.", meaning: "Say the Japanese word.", listen: "Say the meaning." },
    listening: "Listen to the word.",
    hear: "Listen",
    hearAgain: "Listen again",
    noVoice: "The voice is not available right now, so the reading is written out.",
  },
  ja: {
    title: ["見て、声に出して、", "めくる。"],
    lead: "ことばひとつに数秒。意味は選んだ言語で出ます。忘れたカードは、覚えるまでもう一度出ます。",
    pack: { ...ja.pack, materialNone: "まだありません。教材のことばを選んで「お気に入り」を押すと、{pack}に入ります。", official: "{level}の語彙リスト", inside: "{pack}のことば {n}語" },
    stock: "{pack}は{total}語、この条件では{n}語です。",
    none: {
      due: "{pack}には今日復習することばがありません。新しいことばは「まだ見ていない」を選んでください。",
      new: "{pack}のことばはすべて学習済みです。もう一度見るには「すべて」を選んでください。",
      bookmark: "{pack}にお気に入りのことばはまだありません。",
      all: "{pack}のカードはまだありません。",
    },
    often: {
      title: "よく忘れることば",
      lead: "2回以上忘れたことばです。カードを押すと Kanji & Vocabulary Master Class の授業が開きます。",
      none: "まだありません。2回以上忘れたことばがここに出ます。",
    },
    due: { ...ja.due, title: "復習の時間です：{n}語" },
    open: "カードを押すと Kanji & Vocabulary Master Class の授業が開きます。",
    way: "カードの向き",
    ways: { ja: "日本語から意味", meaning: "意味から日本語", listen: "音声から意味" },
    sample: "film",
    ask: { ja: "読み方と意味を声に出しましょう。", meaning: "日本語で言ってみましょう。", listen: "意味を言ってみましょう。" },
    listening: "ことばを聞いてください。",
    hear: "聞く",
    hearAgain: "もう一度聞く",
    noVoice: "今は音声が使えないため、読み方を表示しています。",
  },
};
const full = (locale: AuthLocale): VocabText => ({ ...FLASHCARD_TEXT[locale], code: "KT", ...OWN[locale] });
export const VOCAB_FLASHCARD_TEXT: Record<AuthLocale, VocabText> = { id: full("id"), en: full("en"), ja: full("ja") };
