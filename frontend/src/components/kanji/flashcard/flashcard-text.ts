/** Teks Kanji Flashcard (docs/167) dalam tiga bahasa, juga dasar teks Vocabulary Flashcard (docs/171). {n} dan sejenisnya diisi lewat fill(). */
import { createContext, useContext } from "react";
import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";

export type CardSource = "due" | "new" | "bookmark" | "all";

export type FlashText = {
  /** Awalan nama paket. */
  code: string;
  title: [string, string];
  lead: string;
  settings: string;
  level: string;
  source: string;
  sources: Record<CardSource, string>;
  outside: string;
  pack: { title: string; material: string; materialNone: string; official: string; all: string; inside: string; fresh: string; going: string; done: string; got: string; due: string; next: string };
  amount: string;
  seconds: string;
  free: string;
  start: string;
  loading: string;
  stock: string;
  none: Record<CardSource, string>;
  /** Kartu semua level yang waktunya diulang. */
  due: { title: string; lead: string; name: string };
  failed: string;
  retry: string;
  often: { title: string; lead: string; none: string };
  rest: { title: string; lead: string; steps: [string, string][] };
  quit: string;
  deck: string;
  count: string;
  again: string;
  say: string;
  turnsIn: string;
  tap: string;
  turn: string;
  space: string;
  forgot: string;
  forgotNote: string;
  got: string;
  tomorrow: string;
  inDays: string;
  same: string;
  keys: [string, string];
  lesson: string;
  kun: string;
  on: string;
  listen: string;
  sound: string;
  silent: string;
  mix: [string, string];
  perfect: [string, string];
  average: string;
  warm: string;
  repeat: string;
  next: string;
  other: string;
  sec: string;
  open: string;
  unsaved: string;
  save: string;
};

export const FLASHCARD_TEXT: Record<AuthLocale, FlashText> = {
  id: {
    code: "KJ",
    title: ["Lihat, ingat,", "balik kartunya."],
    lead: "Satu kanji, beberapa detik. Yang kamu lupa muncul lagi sampai kamu ingat.",
    settings: "Pengaturan kartu",
    level: "Level",
    source: "Kartu yang keluar",
    sources: { due: "Perlu diulang", new: "Belum pernah", bookmark: "Favorit", all: "Semua" },
    outside: "Luar",
    pack: { title: "Pilih paketmu", material: "Dari materi dan favoritmu", materialNone: "Belum ada. Blok kanji di materi lalu tekan Favorit, kanjinya langsung masuk ke {pack}.", official: "Daftar kanji {level}", all: "Semua paket", inside: "Isi {pack}, {n} kanji", fresh: "Belum mulai", going: "Sedang dipelajari {x}/{n}", done: "Selesai", got: "Sudah ingat", due: "Perlu diulang", next: "Buka {pack}" },
    amount: "Jumlah",
    seconds: "Detik per kartu",
    free: "Bebas",
    start: "Mulai {n} kartu",
    loading: "Memuat kartu",
    stock: "{pack} berisi {total} kanji, {n} di pilihan ini.",
    none: {
      due: "Tidak ada kanji di {pack} yang perlu diulang hari ini. Pilih Belum pernah untuk kanji baru.",
      new: "Semua kanji di {pack} sudah pernah kamu pelajari. Pilih Semua untuk mengulangnya.",
      bookmark: "Belum ada kanji di {pack} yang masuk favoritmu.",
      all: "Belum ada kartu di {pack}.",
    },
    due: { title: "{n} kanji waktunya diulang", lead: "Dari semua level, yang paling lama menunggu keluar dulu.", name: "Waktunya diulang" },
    failed: "Kartunya gagal dimuat.",
    retry: "Coba lagi",
    often: {
      title: "Kanji yang masih sering lupa",
      lead: "Lupa dua kali atau lebih. Tekan satu kartu untuk membuka pelajarannya di Kanji & Vocabulary Master Class.",
      none: "Belum ada. Kanji yang kamu lupa dua kali atau lebih akan muncul di sini.",
    },
    rest: {
      title: "Makin ingat, makin jarang muncul",
      lead: "Setiap kali kamu menjawab ingat, kartunya beristirahat lebih lama. Sekali lupa, mulai lagi dari besok.",
      steps: [["Hari ini", "lihat"], ["Besok", "ingat ke-1"], ["6 hari", "ingat ke-2"], ["15 hari", "ingat ke-3"], ["38 hari", "ingat ke-4"]],
    },
    quit: "Keluar",
    deck: "{level}, {pack}",
    count: "{x} dari {n}",
    again: "Mengulang, sisa {n}",
    say: "Ucapkan arti dan bacaannya.",
    turnsIn: "Kartunya terbalik sendiri dalam {n} detik.",
    tap: "Balik kartunya kalau sudah siap.",
    turn: "Balik sekarang",
    space: "Spasi",
    forgot: "Lupa",
    forgotNote: "muncul lagi di putaran ini",
    got: "Ingat",
    tomorrow: "muncul lagi besok",
    inDays: "muncul lagi {n} hari lagi",
    same: "jadwalnya tetap",
    keys: ["lupa", "ingat"],
    lesson: "Buka pelajaran",
    kun: "Kun",
    on: "On",
    listen: "Dengarkan bacaannya",
    sound: "Suara",
    silent: "Suara server sedang tidak bisa dipakai. Kartunya tetap bisa dimainkan.",
    mix: ["{a} langsung ingat,", "{b} sempat lupa."],
    perfect: ["{a} kartu,", "langsung ingat semua."],
    average: "Rata-rata {n} detik sebelum kartunya dibalik.",
    warm: "Ulang yang tadi lupa sekarang, selagi masih hangat.",
    repeat: "Ulang {n} kartu",
    next: "Ambil {n} kartu berikutnya",
    other: "Pilih kartu lain",
    sec: "{n} dtk",
    open: "Tekan satu kartu untuk membuka pelajarannya di Kanji & Vocabulary Master Class.",
    unsaved: "{n} jawaban belum tersimpan.",
    save: "Coba simpan lagi",
  },
  en: {
    code: "KJ",
    title: ["Look, recall,", "flip the card."],
    lead: "One kanji, a few seconds. The ones you forget come back until you remember them.",
    settings: "Card settings",
    level: "Level",
    source: "Cards to show",
    sources: { due: "Due for review", new: "Never seen", bookmark: "Favorites", all: "All" },
    outside: "Other",
    pack: { title: "Pick your pack", material: "From your lessons and favorites", materialNone: "Nothing yet. Highlight a kanji in a lesson and press Favorite, and it goes straight into {pack}.", official: "{level} kanji list", all: "All packs", inside: "Inside {pack}, {n} kanji", fresh: "Not started", going: "In progress {x}/{n}", done: "Finished", got: "Remembered", due: "Due for review", next: "Open {pack}" },
    amount: "Amount",
    seconds: "Seconds per card",
    free: "No limit",
    start: "Start {n} cards",
    loading: "Loading cards",
    stock: "{pack} has {total} kanji, {n} in this selection.",
    none: {
      due: "No kanji to review in {pack} today. Choose Never seen for new kanji.",
      new: "You have already studied every kanji in {pack}. Choose All to go over them again.",
      bookmark: "No favorite kanji in {pack} yet.",
      all: "No cards in {pack} yet.",
    },
    due: { title: "Kanji due for review: {n}", lead: "From every level, the longest waiting first.", name: "Due for review" },
    failed: "The cards could not be loaded.",
    retry: "Try again",
    often: {
      title: "Kanji you still forget",
      lead: "Forgotten twice or more. Press a card to open its lesson in Kanji & Vocabulary Master Class.",
      none: "Nothing yet. Kanji you forget twice or more will appear here.",
    },
    rest: {
      title: "The better you know it, the less it shows up",
      lead: "Each time you remember a card, it rests longer. Forget it once and it starts again from tomorrow.",
      steps: [["Today", "first look"], ["Tomorrow", "1st recall"], ["6 days", "2nd recall"], ["15 days", "3rd recall"], ["38 days", "4th recall"]],
    },
    quit: "Leave",
    deck: "{level}, {pack}",
    count: "{x} of {n}",
    again: "Second try, {n} left",
    say: "Say the meaning and the reading.",
    turnsIn: "The card flips by itself in {n} seconds.",
    tap: "Flip the card when you are ready.",
    turn: "Flip now",
    space: "Space",
    forgot: "Forgot",
    forgotNote: "comes back in this round",
    got: "Got it",
    tomorrow: "comes back tomorrow",
    inDays: "comes back in {n} days",
    same: "schedule stays the same",
    keys: ["forgot", "got it"],
    lesson: "Open lesson",
    kun: "Kun",
    on: "On",
    listen: "Listen to the readings",
    sound: "Sound",
    silent: "The server voice is not available right now. You can still play the cards.",
    mix: ["{a} right away,", "{b} slipped."],
    perfect: ["{a} cards,", "all right away."],
    average: "{n} seconds on average before the flip.",
    warm: "Repeat the ones you forgot now, while they are fresh.",
    repeat: "Repeat {n} cards",
    next: "Take the next {n} cards",
    other: "Choose other cards",
    sec: "{n} s",
    open: "Press a card to open its lesson in Kanji & Vocabulary Master Class.",
    unsaved: "{n} answers are not saved yet.",
    save: "Try saving again",
  },
  ja: {
    code: "KJ",
    title: ["見て、思い出して、", "めくる。"],
    lead: "漢字ひとつに数秒。忘れたカードは、覚えるまでもう一度出ます。",
    settings: "カードの設定",
    level: "レベル",
    source: "出すカード",
    sources: { due: "復習", new: "まだ見ていない", bookmark: "お気に入り", all: "すべて" },
    outside: "外",
    pack: { title: "パックを選ぶ", material: "教材とお気に入りから", materialNone: "まだありません。教材の漢字を選んで「お気に入り」を押すと、{pack}に入ります。", official: "{level}の漢字リスト", all: "全パック", inside: "{pack}の漢字 {n}字", fresh: "まだ", going: "学習中 {x}/{n}", done: "完了", got: "覚えた", due: "復習", next: "{pack}を開く" },
    amount: "枚数",
    seconds: "1枚の秒数",
    free: "自由",
    start: "{n}枚はじめる",
    loading: "読み込み中",
    stock: "{pack}は{total}字、この条件では{n}字です。",
    none: {
      due: "{pack}には今日復習する漢字がありません。新しい漢字は「まだ見ていない」を選んでください。",
      new: "{pack}の漢字はすべて学習済みです。もう一度見るには「すべて」を選んでください。",
      bookmark: "{pack}にお気に入りの漢字はまだありません。",
      all: "{pack}のカードはまだありません。",
    },
    due: { title: "復習の時間です：{n}字", lead: "全レベルから、長く待っているカードが先に出ます。", name: "今日の復習" },
    failed: "カードを読み込めませんでした。",
    retry: "もう一度",
    often: {
      title: "よく忘れる漢字",
      lead: "2回以上忘れた漢字です。カードを押すと Kanji & Vocabulary Master Class の授業が開きます。",
      none: "まだありません。2回以上忘れた漢字がここに出ます。",
    },
    rest: {
      title: "覚えるほど、出る回数が減る",
      lead: "「覚えていた」と答えるたびに、次に出るまでの日数が長くなります。一度忘れると、また明日からです。",
      steps: [["今日", "見る"], ["明日", "1回目"], ["6日後", "2回目"], ["15日後", "3回目"], ["38日後", "4回目"]],
    },
    quit: "終わる",
    deck: "{level} {pack}",
    count: "{x} / {n}",
    again: "もう一度、残り{n}枚",
    say: "意味と読み方を声に出しましょう。",
    turnsIn: "あと{n}秒で自動でめくれます。",
    tap: "準備ができたらめくってください。",
    turn: "めくる",
    space: "スペース",
    forgot: "忘れた",
    forgotNote: "この回でもう一度出ます",
    got: "覚えていた",
    tomorrow: "明日また出ます",
    inDays: "{n}日後にまた出ます",
    same: "予定は変わりません",
    keys: ["忘れた", "覚えていた"],
    lesson: "授業を開く",
    kun: "訓",
    on: "音",
    listen: "読み方を聞く",
    sound: "音声",
    silent: "サーバーの音声は今使えません。カードはそのまま使えます。",
    mix: ["すぐ思い出せた {a}枚、", "忘れた {b}枚。"],
    perfect: ["{a}枚、", "全部すぐ思い出せた。"],
    average: "めくるまで平均{n}秒。",
    warm: "忘れたカードは、今のうちにもう一度。",
    repeat: "{n}枚をもう一度",
    next: "次の{n}枚へ",
    other: "別のカードを選ぶ",
    sec: "{n}秒",
    open: "カードを押すと Kanji & Vocabulary Master Class の授業が開きます。",
    unsaved: "{n}件の答えがまだ保存されていません。",
    save: "もう一度保存する",
  },
};

/** Halaman yang bukan kanji mengisi teksnya sendiri di sini, supaya bagian yang dipakai bersama menulis kata yang benar. */
export const FlashTextContext = createContext<FlashText | null>(null);
export function useFlashText(): FlashText {
  const { locale } = useI18n();
  return useContext(FlashTextContext) ?? FLASHCARD_TEXT[locale];
}
