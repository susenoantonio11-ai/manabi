/** Teks Kanji Flashcard (docs/167) dalam tiga bahasa. {n} dan sejenisnya diisi lewat fill(). */
import type { AuthLocale } from "@/lib/i18n/auth-i18n";

export type CardSource = "due" | "new" | "bookmark" | "all";

type Text = {
  title: [string, string];
  lead: string;
  settings: string;
  level: string;
  source: string;
  /** [di komputer, di ponsel] */
  sources: Record<CardSource, [string, string]>;
  amount: string;
  seconds: string;
  free: string;
  start: string;
  loading: string;
  stock: string;
  none: Record<CardSource, string>;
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

export const FLASHCARD_TEXT: Record<AuthLocale, Text> = {
  id: {
    title: ["Lihat, ingat,", "balik kartunya."],
    lead: "Satu kanji, beberapa detik. Yang kamu lupa muncul lagi sampai kamu ingat.",
    settings: "Pengaturan kartu",
    level: "Level",
    source: "Kartu yang keluar",
    sources: { due: ["Perlu diulang", "Diulang"], new: ["Belum pernah", "Baru"], bookmark: ["Favorit", "Favorit"], all: ["Semua", "Semua"] },
    amount: "Jumlah",
    seconds: "Detik per kartu",
    free: "Bebas",
    start: "Mulai {n} kartu",
    loading: "Memuat kartu",
    stock: "Kanji {level} ada {total} kartu, {n} di pilihan ini.",
    none: {
      due: "Tidak ada kanji {level} yang perlu diulang hari ini. Pilih Belum pernah untuk kanji baru.",
      new: "Semua kanji {level} sudah pernah kamu pelajari. Pilih Semua untuk mengulangnya.",
      bookmark: "Belum ada kanji {level} di favoritmu.",
      all: "Belum ada kartu {level}.",
    },
    failed: "Kartunya gagal dimuat.",
    retry: "Coba lagi",
    often: {
      title: "Kanji yang masih sering lupa",
      lead: "Lupa dua kali atau lebih. Tekan satu kartu untuk membuka pelajarannya di Kanji Master Class.",
      none: "Belum ada. Kanji yang kamu lupa dua kali atau lebih akan muncul di sini.",
    },
    rest: {
      title: "Makin ingat, makin jarang muncul",
      lead: "Setiap kali kamu menjawab ingat, kartunya beristirahat lebih lama. Sekali lupa, mulai lagi dari besok.",
      steps: [["Hari ini", "lihat"], ["Besok", "ingat ke-1"], ["6 hari", "ingat ke-2"], ["15 hari", "ingat ke-3"], ["38 hari", "ingat ke-4"]],
    },
    quit: "Keluar",
    deck: "Kanji {level}",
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
    mix: ["{a} langsung ingat,", "{b} sempat lupa."],
    perfect: ["{a} kartu,", "langsung ingat semua."],
    average: "Rata-rata {n} detik sebelum kartunya dibalik.",
    warm: "Ulang yang tadi lupa sekarang, selagi masih hangat.",
    repeat: "Ulang {n} kartu",
    next: "Ambil {n} kartu berikutnya",
    other: "Pilih kartu lain",
    sec: "{n} dtk",
    open: "Tekan satu kartu untuk membuka pelajarannya di Kanji Master Class.",
    unsaved: "{n} jawaban belum tersimpan.",
    save: "Coba simpan lagi",
  },
  en: {
    title: ["Look, recall,", "flip the card."],
    lead: "One kanji, a few seconds. The ones you forget come back until you remember them.",
    settings: "Card settings",
    level: "Level",
    source: "Cards to show",
    sources: { due: ["Due for review", "Review"], new: ["Never seen", "New"], bookmark: ["Favorites", "Favorites"], all: ["All", "All"] },
    amount: "Amount",
    seconds: "Seconds per card",
    free: "No limit",
    start: "Start {n} cards",
    loading: "Loading cards",
    stock: "Kanji {level} has {total} cards, {n} in this selection.",
    none: {
      due: "No {level} kanji to review today. Choose Never seen for new kanji.",
      new: "You have already studied every {level} kanji. Choose All to go over them again.",
      bookmark: "No {level} kanji in your favorites yet.",
      all: "No {level} cards yet.",
    },
    failed: "The cards could not be loaded.",
    retry: "Try again",
    often: {
      title: "Kanji you still forget",
      lead: "Forgotten twice or more. Press a card to open its lesson in Kanji Master Class.",
      none: "Nothing yet. Kanji you forget twice or more will appear here.",
    },
    rest: {
      title: "The better you know it, the less it shows up",
      lead: "Each time you remember a card, it rests longer. Forget it once and it starts again from tomorrow.",
      steps: [["Today", "first look"], ["Tomorrow", "1st recall"], ["6 days", "2nd recall"], ["15 days", "3rd recall"], ["38 days", "4th recall"]],
    },
    quit: "Leave",
    deck: "Kanji {level}",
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
    mix: ["{a} right away,", "{b} slipped."],
    perfect: ["{a} cards,", "all right away."],
    average: "{n} seconds on average before the flip.",
    warm: "Repeat the ones you forgot now, while they are fresh.",
    repeat: "Repeat {n} cards",
    next: "Take the next {n} cards",
    other: "Choose other cards",
    sec: "{n} s",
    open: "Press a card to open its lesson in Kanji Master Class.",
    unsaved: "{n} answers are not saved yet.",
    save: "Try saving again",
  },
  ja: {
    title: ["見て、思い出して、", "めくる。"],
    lead: "漢字ひとつに数秒。忘れたカードは、覚えるまでもう一度出ます。",
    settings: "カードの設定",
    level: "レベル",
    source: "出すカード",
    sources: { due: ["復習", "復習"], new: ["まだ見ていない", "新しい"], bookmark: ["お気に入り", "お気に入り"], all: ["すべて", "すべて"] },
    amount: "枚数",
    seconds: "1枚の秒数",
    free: "自由",
    start: "{n}枚はじめる",
    loading: "読み込み中",
    stock: "{level}の漢字は{total}枚、この条件では{n}枚です。",
    none: {
      due: "今日復習する{level}の漢字はありません。新しい漢字は「まだ見ていない」を選んでください。",
      new: "{level}の漢字はすべて学習済みです。もう一度見るには「すべて」を選んでください。",
      bookmark: "{level}のお気に入りの漢字はまだありません。",
      all: "{level}のカードはまだありません。",
    },
    failed: "カードを読み込めませんでした。",
    retry: "もう一度",
    often: {
      title: "よく忘れる漢字",
      lead: "2回以上忘れた漢字です。カードを押すと Kanji Master Class の授業が開きます。",
      none: "まだありません。2回以上忘れた漢字がここに出ます。",
    },
    rest: {
      title: "覚えるほど、出る回数が減る",
      lead: "「覚えていた」と答えるたびに、次に出るまでの日数が長くなります。一度忘れると、また明日からです。",
      steps: [["今日", "見る"], ["明日", "1回目"], ["6日後", "2回目"], ["15日後", "3回目"], ["38日後", "4回目"]],
    },
    quit: "終わる",
    deck: "漢字 {level}",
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
    mix: ["すぐ思い出せた {a}枚、", "忘れた {b}枚。"],
    perfect: ["{a}枚、", "全部すぐ思い出せた。"],
    average: "めくるまで平均{n}秒。",
    warm: "忘れたカードは、今のうちにもう一度。",
    repeat: "{n}枚をもう一度",
    next: "次の{n}枚へ",
    other: "別のカードを選ぶ",
    sec: "{n}秒",
    open: "カードを押すと Kanji Master Class の授業が開きます。",
    unsaved: "{n}件の答えがまだ保存されていません。",
    save: "もう一度保存する",
  },
};
