// Teks latihan bicara 話す (docs/249) dalam tiga bahasa. Kuncinya sama dengan speak-data.ts. Arti kosong di versi Jepang.
import type { AuthLocale } from "@/lib/i18n/auth-i18n";
import type { TalkId } from "./choukai-master-data";
import type { FixId } from "./speak-data";
import lessons from "./speak-lessons.json";

type SpeakText = {
  step: string;
  tag: string;
  title: string;
  lead: string;
  plan: [string, string][];
  micNote: [string, string];
  role: string;
  enterMic: string;
  enterTap: string;
  guest: string;
  parts: string[];
  partTitle: [string, string][];
  virtual: string;
  you: string;
  waits: string;
  speaking: string;
  talkNow: string;
  heardOk: string;
  again: string;
  slower: string;
  normal: string;
  help: string[];
  helpLabel: string;
  mic: string;
  micOn: string;
  listen: string;
  stuck: string;
  show: string;
  hide: string;
  noteTurn: string;
  noteCall: string;
  noteFree: string;
  noteMic: string;
  notCaught: string;
  micError: Record<"unsupported" | "denied" | "silent" | "failed", string>;
  soundFailed: string;
  card: [string, string, string, string];
  sumTitle: string;
  sumLead: string;
  fixTitle: string;
  fixNone: string;
  fixScope: string;
  fixWhy: Record<FixId, string>;
  yours: string;
  hear: string;
  knotsTitle: string;
  knots: [string, string][];
  tryNext: string[];
  allKnots: string;
  endNote: [string, string];
  redoCall: string;
  done: string;
  mean: Record<string, string>;
  /** Niat tiap arah jawaban, dua per giliran. */
  intent: Record<string, [string, string]>;
  optionMean: Record<string, [string, string]>;
};

const id: SpeakText = {
  step: "Bicara",
  tag: "今日の会話",
  title: "Hari ini kamu membuat janji bertemu dengan teman.",
  lead: "Kelas bicara sekitar 15 menit",
  plan: [
    ["2 menit", "Sensei menyapa, kamu menjawab"],
    ["4 menit", "Tanya jawab bergiliran dengan ミンさん dan アンディさん"],
    ["3 menit", "Menelepon アンディさん untuk menentukan jam dan tempat"],
    ["5 menit", "Mengobrol dengan Sensei"],
    ["1 menit", "Melihat kalimat yang perlu dibetulkan"],
  ],
  micNote: ["Kelas ini memakai mikrofon.", "Suaramu diubah menjadi tulisan oleh layanan suara browser, dan MANABI tidak menyimpan rekamannya. ミンさん dan アンディさん adalah teman virtual, suaranya dibuat mesin."],
  role: "Di kelas ini kamu berperan sebagai リナさん.",
  enterMic: "Izinkan mikrofon dan masuk",
  enterTap: "Masuk tanpa mikrofon",
  guest: "Latihan bicara terbuka untuk siswa MANABI.",
  parts: ["Sapa", "Bergiliran", "Situasi", "Obrolan", "Rangkuman"],
  partTitle: [
    ["Menyapa Sensei", "Jawab dengan satu kalimat, lalu tambah satu lagi."],
    ["Tanya jawab bergiliran", "Dengarkan temanmu. Giliranmu bisa datang kapan saja."],
    ["Menelepon アンディさん", "Jawabannya bisa di luar dugaan."],
    ["Mengobrol dengan Sensei", "Tidak ada jawaban yang harus dihafal."],
  ],
  virtual: "Teman virtual, suara dibuat mesin",
  you: "kamu",
  waits: "{n} menunggu jawabanmu",
  speaking: "{n} sedang bicara",
  talkNow: "Bicaralah dengan santai",
  heardOk: "Terdengar jelas",
  again: "Ulangi",
  slower: "Lebih pelan",
  normal: "Kecepatan biasa",
  help: ["Suara saja", "Tulisan", "Dengan arti"],
  helpLabel: "Bantuan membaca",
  mic: "Tekan lalu bicara",
  micOn: "Kamu sedang bicara",
  listen: "Dengarkan",
  stuck: "Bingung? Coba salah satu:",
  show: "Lihat kalimatnya",
  hide: "Tutup kalimatnya",
  noteTurn: "Perhatikan siapa yang ditanya. Berikutnya bisa kamu.",
  noteCall: "Kalau tidak paham, ulangi kata yang kamu dengar lalu tambahkan ですか。",
  noteFree: "Jawaban Sensei di bagian ini sudah disiapkan. Untuk mengobrol bebas, buka Chat Sensei di kanan bawah.",
  noteMic: "Tidak perlu sempurna. Tekan tombolnya lagi kalau sudah selesai bicara.",
  notCaught: "Terdengar: 「{t}」. Belum cocok dengan arah percakapannya. Coba sekali lagi, atau tekan salah satu saran.",
  micError: {
    unsupported: "Browser ini belum punya pengenal suara. Tekan salah satu saran untuk menjawab.",
    denied: "Mikrofon belum diizinkan di browser. Tekan salah satu saran untuk menjawab.",
    silent: "Belum ada suara yang tertangkap. Coba sekali lagi.",
    failed: "Mikrofon belum bisa dipakai. Tekan salah satu saran untuk menjawab.",
  },
  soundFailed: "Suaranya belum bisa diputar. Tekan Ulangi.",
  card: ["Kamu menelepon アンディさん", "Buat janji untuk pergi ke Shinjuku. Cari tahu:", "Jam berapa", "Bertemu di mana"],
  sumTitle: "今日の会話",
  sumLead: "Percakapanmu hari ini. Tanpa nilai, cukup dibaca dan diucapkan lagi.",
  fixTitle: "Kalimat yang perlu dibetulkan",
  fixNone: "Tidak ada kalimat yang perlu dibetulkan",
  fixScope: "Yang diperiksa otomatis baru dua partikel: に dan で untuk jam dan tempat, dan が dengan 欲しい.",
  fixWhy: { time: "Jam memakai に. Tempat kegiatan memakai で.", want: "Dengan 欲しい, bendanya memakai が." },
  yours: "Kalimat yang kamu ucapkan",
  hear: "Dengar",
  knotsTitle: "Simpul yang kamu pakai",
  knots: [
    ["Mulai", "membuka pembicaraan"],
    ["Tanda mendengar", "いいですね、へえ"],
    ["Jawab dan tambah satu", "menjawab lalu bertanya balik"],
    ["Sambung lagi", "mengulang yang belum jelas"],
    ["Tutup", "mengakhiri dengan sopan"],
  ],
  tryNext: [
    "Lain kali, coba buka pembicaraan dengan すみません、今、いいですか。",
    "Lain kali, coba selipkan へえ、そうなんですか。",
    "Lain kali, coba tambah satu pertanyaan setelah menjawab.",
    "Lain kali, coba ulangi kata yang belum jelas, misalnya アルバイト、ですか。",
    "Lain kali, coba tutup dengan じゃ、また。",
  ],
  allKnots: "Kelima simpul terpakai. Lain kali, coba tanpa tulisan.",
  endNote: ["Percakapan ini tidak disimpan.", "Ulangi kapan saja, dan coba arah jawaban yang lain supaya percakapannya berubah."],
  redoCall: "Ulangi teleponnya",
  done: "Mulai dari awal",
  mean: {
    s1: "Halo semuanya. Apa kabar?", s2: "Saya juga baik. Terima kasih.", s3: "Begitu ya. Kalau begitu, hari ini kita banyak bicara.", s4: "Hari ini kita membuat janji. Min, tolong tanya Andi.",
    m1: "Andi, hari Minggu ada waktu?", a1: "Ya, ada. Kalau Min?", m2: "Kalau saya, hari Minggu kerja paruh waktu.", a2: "Begitu ya. Kalau Rina? Ada waktu?",
    a3: "Bagaimana kalau ke Shinjuku? Saya mau beli sepatu.", a4: "Hari Sabtu ya. Bisa. Bagaimana kalau ke Shinjuku?", a5: "Syukurlah. Nanti telepon saya, ya.", a6: "Naik kereta. Nanti telepon saya, ya.",
    a7: "Ya, bisa. Rina, kita bertemu jam berapa?", a8: "Ah, maaf. Jam tiga agak susah. Saya ada kerja paruh waktu.", a9: "Saya lebih suka jam empat. Tapi di depan stasiun ramai, lho.",
    a10: "Jam empat, boleh. Kalau begitu jam empat di depan stasiun.", a11: "Selesai jam setengah empat. Bagaimana kalau jam empat di depan stasiun?", a12: "Boleh. Kalau begitu jam empat di depan toko buku.",
    s5: "Rina, mau apa di Shinjuku?", s6: "Jadi mau sepatu putih, ya. Kenapa pilih yang putih?", s7: "Bagus. Mau makan apa?", s8: "Saya suka biru. Rina, bicaramu bagus.",
    s9: "Begitu ya. Semoga ada sepatu yang bagus.", s10: "Saya juga suka ramen. Rina, bicaramu bagus.", s11: "Bagus. Semoga ada tempat makan yang enak.",
  },
  intent: {
    t1: ["Jawab, lalu tanya balik", "Bilang kamu agak mengantuk"], t2: ["Jawab bisa, lalu tanya mau ke mana", "Tolak halus, lalu tawarkan hari Sabtu"],
    t3: ["Tunjukkan kamu setuju dan mau ikut", "Ulangi nama tempatnya, lalu tanya caranya"], t4: ["Sapa, lalu tanya apakah dia bisa bicara", "Sebut namamu dulu"],
    t5: ["Usulkan jam tiga di depan stasiun", "Tanya dulu dia lebih suka jam berapa"], t6: ["Tawarkan jam lain", "Pastikan yang kamu dengar, lalu tanya selesainya"],
    t7: ["Tawarkan tempat lain", "Tetap di depan stasiun"], t8: ["Tutup percakapan dengan sopan", "Pastikan jamnya sekali lagi"],
    t9: ["Cerita barang yang mau dibeli", "Cerita mau makan bersama teman"], t10: ["Beri alasan, lalu tanya Sensei", "Bilang untuk bekerja"], t11: ["Jawab, lalu tanya Sensei", "Jawab singkat"],
  },
  optionMean: {
    t1: ["Ya, baik. Kalau Sensei?", "Agak mengantuk."], t2: ["Ya, ada. Mau pergi ke mana?", "Hari Minggu agak susah. Bagaimana kalau Sabtu?"],
    t3: ["Boleh. Saya juga mau belanja.", "Shinjuku, ya? Naik apa ke sana?"], t4: ["Halo, Andi. Sekarang bisa bicara?", "Halo, ini Rina. Ini Andi?"],
    t5: ["Ayo bertemu jam tiga di depan stasiun.", "Ayo bertemu di depan stasiun. Enaknya jam berapa?"], t6: ["Kalau begitu, bagaimana kalau jam empat?", "Kerja, ya? Selesai jam berapa?"],
    t7: ["Kalau begitu, bagaimana kalau di depan toko buku?", "Tidak apa-apa. Lebih baik di depan stasiun."], t8: ["Baik. Sampai nanti.", "Jam empat, ya. Baik. Sampai nanti."],
    t9: ["Beli sepatu. Saya mau sepatu putih.", "Makan bersama teman."], t10: ["Karena lucu. Sensei suka warna apa?", "Karena dipakai untuk kerja."], t11: ["Saya mau makan ramen. Kalau Sensei?", "Saya mau makan sushi."],
  },
};

const en: SpeakText = {
  ...id,
  step: "Speak",
  title: "Today you make plans to meet a friend.",
  lead: "A speaking class of about 15 minutes",
  plan: [
    ["2 min", "Sensei greets you and you answer"],
    ["4 min", "Taking turns with ミンさん and アンディさん"],
    ["3 min", "Calling アンディさん to settle the time and place"],
    ["5 min", "Chatting with Sensei"],
    ["1 min", "Looking at sentences to fix"],
  ],
  micNote: ["This class uses the microphone.", "Your voice is turned into text by the browser's speech service, and MANABI does not keep the recording. ミンさん and アンディさん are virtual classmates with machine-generated voices."],
  role: "In this class you play リナさん.",
  enterMic: "Allow the microphone and enter",
  enterTap: "Enter without the microphone",
  guest: "Speaking practice is open to MANABI students.",
  parts: ["Greeting", "Turns", "Situation", "Chat", "Summary"],
  partTitle: [
    ["Greeting Sensei", "Answer with one sentence, then add one more."],
    ["Taking turns", "Listen to your classmates. Your turn can come at any time."],
    ["Calling アンディさん", "The answers may surprise you."],
    ["Chatting with Sensei", "There is no answer to memorise."],
  ],
  virtual: "Virtual classmate, machine-generated voice",
  you: "you",
  waits: "{n} is waiting for your answer",
  speaking: "{n} is speaking",
  talkNow: "Speak at your own pace",
  heardOk: "Heard clearly",
  again: "Repeat",
  slower: "Slower",
  normal: "Normal speed",
  help: ["Sound only", "Text", "With meaning"],
  helpLabel: "Reading help",
  mic: "Press, then speak",
  micOn: "You are speaking",
  listen: "Listen",
  stuck: "Stuck? Try one of these:",
  show: "Show the sentence",
  hide: "Hide the sentence",
  noteTurn: "Notice who is being asked. You may be next.",
  noteCall: "If you did not understand, repeat the word you heard and add ですか。",
  noteFree: "Sensei's answers in this part are prepared. For a free chat, open Sensei Chat at the bottom right.",
  noteMic: "It does not have to be perfect. Press the button again when you have finished speaking.",
  notCaught: "Heard: 「{t}」. It does not fit the conversation yet. Try once more, or press one of the suggestions.",
  micError: {
    unsupported: "This browser has no speech recognition yet. Press one of the suggestions to answer.",
    denied: "The microphone is not allowed in the browser. Press one of the suggestions to answer.",
    silent: "No voice was caught. Try once more.",
    failed: "The microphone cannot be used right now. Press one of the suggestions to answer.",
  },
  soundFailed: "The sound could not be played. Press Repeat.",
  card: ["You are calling アンディさん", "Make plans to go to Shinjuku. Find out:", "What time", "Where to meet"],
  sumLead: "Your conversation today. No score, just read it and say it again.",
  fixTitle: "Sentences to fix",
  fixNone: "No sentence needs fixing",
  fixScope: "Only two particles are checked automatically so far: に and で for time and place, and が with 欲しい.",
  fixWhy: { time: "A time takes に. The place of an action takes で.", want: "With 欲しい, the thing takes が." },
  yours: "Sentences you said",
  hear: "Listen",
  knotsTitle: "Knots you used",
  knots: [
    ["Start", "opening the conversation"],
    ["Listening signal", "いいですね、へえ"],
    ["Answer and add one", "answering, then asking back"],
    ["Reconnect", "repeating what was unclear"],
    ["Close", "ending politely"],
  ],
  tryNext: [
    "Next time, try opening with すみません、今、いいですか。",
    "Next time, try adding へえ、そうなんですか。",
    "Next time, try adding one question after your answer.",
    "Next time, try repeating an unclear word, for example アルバイト、ですか。",
    "Next time, try closing with じゃ、また。",
  ],
  allKnots: "All five knots were used. Next time, try it without text.",
  endNote: ["This conversation is not saved.", "Repeat it any time and try the other answers so the conversation changes."],
  redoCall: "Repeat the call",
  done: "Start over",
  mean: {
    s1: "Hello everyone. How are you?", s2: "I am fine too. Thank you.", s3: "I see. Then let us talk a lot today.", s4: "Today we make plans. Min, please ask Andi.",
    m1: "Andi, are you free on Sunday?", a1: "Yes, I am. How about you, Min?", m2: "On Sunday I have my part-time job.", a2: "I see. How about you, Rina? Are you free?",
    a3: "How about Shinjuku? I want to buy shoes.", a4: "Saturday, right. That works. How about Shinjuku?", a5: "Great. Call me later, okay?", a6: "By train. Call me later, okay?",
    a7: "Yes, I can talk. Rina, what time shall we meet?", a8: "Oh, sorry. Three is a bit difficult. I have my part-time job.", a9: "I prefer four. But it is crowded in front of the station.",
    a10: "Four sounds good. Then four, in front of the station.", a11: "I finish at half past three. How about four in front of the station?", a12: "Sounds good. Then four, in front of the bookshop.",
    s5: "Rina, what will you do in Shinjuku?", s6: "So you want white shoes. Why white?", s7: "Nice. What do you want to eat?", s8: "I like blue. Rina, you spoke well.",
    s9: "I see. I hope you find good shoes.", s10: "I like ramen too. Rina, you spoke well.", s11: "Nice. I hope you find a good place.",
  },
  intent: {
    t1: ["Answer, then ask back", "Say you are a little sleepy"], t2: ["Say you are free, then ask where to go", "Decline gently, then offer Saturday"],
    t3: ["Show that you agree and want to come", "Repeat the place, then ask how to get there"], t4: ["Greet, then ask if he can talk", "Say your name first"],
    t5: ["Suggest three in front of the station", "Ask what time he prefers first"], t6: ["Offer another time", "Confirm what you heard, then ask when it ends"],
    t7: ["Offer another place", "Stay with the station"], t8: ["Close the conversation politely", "Confirm the time once more"],
    t9: ["Say what you want to buy", "Say you will eat with a friend"], t10: ["Give a reason, then ask Sensei", "Say it is for work"], t11: ["Answer, then ask Sensei", "Answer briefly"],
  },
  optionMean: {
    t1: ["Yes, I am fine. And you, Sensei?", "A little sleepy."], t2: ["Yes, I am. Where are we going?", "Sunday is a bit difficult. How about Saturday?"],
    t3: ["Sounds good. I want to shop too.", "Shinjuku? How do we get there?"], t4: ["Hello, Andi. Can you talk now?", "Hello, this is Rina. Is this Andi?"],
    t5: ["Let us meet at three in front of the station.", "Let us meet in front of the station. What time is good?"], t6: ["Then how about four?", "Your part-time job? What time does it end?"],
    t7: ["Then how about in front of the bookshop?", "That is fine. The station is better."], t8: ["All right. See you.", "Four, right. All right. See you."],
    t9: ["I will buy shoes. I want white shoes.", "I will eat with a friend."], t10: ["Because they are cute. What colour do you like, Sensei?", "Because I use them for work."], t11: ["I want to eat ramen. And you, Sensei?", "I want to eat sushi."],
  },
};

const blank = <V,>(o: Record<string, V>, v: V): Record<string, V> => Object.fromEntries(Object.keys(o).map((k) => [k, v]));
const ja: SpeakText = {
  ...id,
  step: "話す",
  title: "今日は友だちと会う約束をします。",
  lead: "約15分の会話クラス",
  plan: [
    ["2分", "先生があいさつをして、あなたが答えます"],
    ["4分", "ミンさん、アンディさんと順番に話します"],
    ["3分", "アンディさんに電話をして、時間と場所を決めます"],
    ["5分", "先生と話します"],
    ["1分", "直したい文を見ます"],
  ],
  micNote: ["このクラスではマイクを使います。", "声はブラウザーの音声サービスで文字になります。MANABIは録音を保存しません。ミンさんとアンディさんはバーチャルの友だちで、声は機械で作成しました。"],
  role: "このクラスでは、あなたはリナさんです。",
  enterMic: "マイクを許可して入る",
  enterTap: "マイクなしで入る",
  guest: "話す練習はMANABIの受講生が使えます。",
  parts: ["あいさつ", "順番", "場面", "会話", "まとめ"],
  partTitle: [
    ["先生にあいさつ", "一文で答えて、もう一文足しましょう。"],
    ["順番に話す", "友だちの話を聞きましょう。いつ聞かれるか分かりません。"],
    ["アンディさんに電話", "思っていない答えが返ってくることもあります。"],
    ["先生と話す", "覚える答えはありません。"],
  ],
  virtual: "バーチャルの友だち、声は機械で作成",
  you: "あなた",
  waits: "{n}があなたの答えを待っています",
  speaking: "{n}が話しています",
  talkNow: "ゆっくり話しましょう",
  heardOk: "よく聞こえました",
  again: "もう一度",
  slower: "ゆっくり",
  normal: "ふつうの速さ",
  help: ["音だけ", "文字", "意味つき"],
  helpLabel: "読むときの助け",
  mic: "押して話す",
  micOn: "話しています",
  listen: "聞きましょう",
  stuck: "困ったら、どちらかを選びましょう。",
  show: "文を見る",
  hide: "文を閉じる",
  noteTurn: "だれが聞かれているか、よく聞きましょう。次はあなたかもしれません。",
  noteCall: "分からないときは、聞こえた言葉をくり返して「ですか」を付けましょう。",
  noteFree: "ここの先生の答えは用意されたものです。自由に話したいときは、右下の先生チャットを開いてください。",
  noteMic: "完璧でなくても大丈夫です。話し終わったら、もう一度ボタンを押してください。",
  notCaught: "聞こえた言葉：「{t}」。会話の流れにまだ合いません。もう一度話すか、ヒントを押してください。",
  micError: {
    unsupported: "このブラウザーには音声認識がありません。ヒントを押して答えてください。",
    denied: "ブラウザーでマイクが許可されていません。ヒントを押して答えてください。",
    silent: "声が聞こえませんでした。もう一度話してください。",
    failed: "今はマイクが使えません。ヒントを押して答えてください。",
  },
  soundFailed: "音声を再生できませんでした。「もう一度」を押してください。",
  card: ["アンディさんに電話します", "新宿へ行く約束をしましょう。決めること：", "何時", "どこで会うか"],
  sumLead: "今日の会話です。点数はありません。読んで、もう一度言ってみましょう。",
  fixTitle: "直したい文",
  fixNone: "直す文はありません",
  fixScope: "自動で確認するのは、時間と場所の「に」「で」と、「欲しい」の「が」だけです。",
  fixWhy: { time: "時間には「に」、動作の場所には「で」を使います。", want: "「欲しい」では、物に「が」を使います。" },
  yours: "あなたが話した文",
  hear: "聞く",
  knotsTitle: "使った結び目",
  knots: [
    ["始める", "話を始める"],
    ["あいづち", "いいですね、へえ"],
    ["答えて一つ足す", "答えてから聞き返す"],
    ["つなぎ直す", "分からない言葉をくり返す"],
    ["終わる", "ていねいに終わる"],
  ],
  tryNext: ["次は「すみません、今、いいですか。」で話を始めてみましょう。", "次は「へえ、そうなんですか。」を入れてみましょう。", "次は答えたあとで質問を一つ足してみましょう。", "次は分からない言葉をくり返してみましょう。例：アルバイト、ですか。", "次は「じゃ、また。」で終わってみましょう。"],
  allKnots: "五つの結び目を全部使いました。次は文字なしでやってみましょう。",
  endNote: ["この会話は保存されません。", "いつでもくり返せます。ほかの答えを選ぶと、会話が変わります。"],
  redoCall: "電話をもう一度",
  done: "最初から",
  mean: blank(id.mean, ""),
  intent: {
    t1: ["答えてから聞き返す", "少し眠いと言う"], t2: ["時間があると答えて、行き先を聞く", "やんわり断って、土曜日を提案する"],
    t3: ["賛成して、いっしょに行きたいと言う", "場所をくり返して、行き方を聞く"], t4: ["あいさつして、今話せるか聞く", "先に名前を言う"],
    t5: ["三時に駅の前を提案する", "先に相手の都合を聞く"], t6: ["ほかの時間を提案する", "聞こえたことを確かめて、終わる時間を聞く"],
    t7: ["ほかの場所を提案する", "駅の前のままにする"], t8: ["ていねいに会話を終える", "時間をもう一度確かめる"],
    t9: ["買いたい物を話す", "友だちと食事をすると話す"], t10: ["理由を言って、先生に聞く", "仕事のためだと言う"], t11: ["答えて、先生に聞く", "短く答える"],
  },
  optionMean: blank(id.optionMean, ["", ""]),
};

export const SPEAK_TEXT: Record<AuthLocale, SpeakText> = { id, en, ja };
export type { SpeakText };

type MadeText = { title: string; call: [string, string]; card: [string, string, string, string]; redo: string; mean?: Record<string, string>; intent?: Record<string, [string, string]> };
const MADE = lessons as unknown as Record<string, { text: Record<AuthLocale, MadeText> }>;
const NO_FIX: Record<AuthLocale, string> = {
  id: "Di percakapan ini belum ada kalimat yang diperiksa otomatis.",
  en: "This conversation has no automatic sentence check yet.",
  ja: "この会話では、まだ自動の確認はありません。",
};
const REDO: Record<AuthLocale, string> = { id: "Ulangi bagian 場面", en: "Repeat the 場面 part", ja: "場面をもう一度" };
/** Teks kelas bicara satu pertemuan buku 会話. Judul, tugas, dan artinya dari paket bukunya, jadi mengikuti bahasa buku. */
export function bookSpeakText(locale: AuthLocale, b: { title: string; call: [string, string]; card: [string, string, string, string]; said: Record<string, { tr: string }>; turns: Record<string, { intent: string; tr: string }[]> }): SpeakText {
  const T = SPEAK_TEXT[locale];
  const each = (f: (x: { intent: string; tr: string }) => string) => Object.fromEntries(Object.entries(b.turns).map(([k, v]) => [k, [f(v[0]), f(v[1])] as [string, string]]));
  return {
    ...T,
    title: b.title,
    plan: T.plan.map((row, i) => (i === 2 ? [row[0], b.call[0]] : row)) as [string, string][],
    partTitle: T.partTitle.map((row, i) => (i === 2 ? b.call : row)) as [string, string][],
    card: b.card,
    redoCall: REDO[locale],
    fixScope: NO_FIX[locale],
    mean: Object.fromEntries(Object.entries(b.said).map(([k, v]) => [k, v.tr])),
    intent: each((x) => x.intent),
    optionMean: each((x) => x.tr),
  };
}

/** Teks kelas bicara satu percakapan. "Di toko" memakai teks dasarnya, kelas lain menimpa bagian yang khusus. */
export function speakText(locale: AuthLocale, talk: TalkId): SpeakText {
  const T = SPEAK_TEXT[locale];
  const m = MADE[talk]?.text[locale];
  if (!m) return T;
  return {
    ...T,
    title: m.title,
    plan: T.plan.map((row, i) => (i === 2 ? [row[0], m.call[0]] : row)) as [string, string][],
    partTitle: T.partTitle.map((row, i) => (i === 2 ? m.call : row)) as [string, string][],
    card: m.card,
    redoCall: m.redo,
    fixScope: NO_FIX[locale],
    mean: m.mean ?? {},
    intent: m.intent ?? {},
    optionMean: {},
  };
}
