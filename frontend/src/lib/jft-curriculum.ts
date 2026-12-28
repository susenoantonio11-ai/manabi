/**
 * Kurikulum kelas JFT-Basic (MANABI_JFT_Class_Complete_Kit, docs/45).
 * Lima fokus: Grammar, Vocabulary, Reading, Choukai, Kanji. Isi pelajaran adalah materi ajar MANABI
 * (pola kalimat, kosakata tematik, teks pendek buatan sendiri) dengan arti Indonesia dan Inggris.
 * - Kanji: hanya daftar huruf. Arti, onyomi, kunyomi diambil dari Kanji Library (/kanji-library/kanji/{char})
 *   dan urutan goresan dari data KanjiVG lewat pemutar StrokeOrder yang sudah ada.
 * - Choukai: belum ada audio JFT di MANABI, jadi modulnya tampil "Segera" dan kelas mengarah ke Choukai yang ada.
 * Modul tanpa pertemuan berarti materinya belum disusun, bukan data contoh.
 */
export type JftCategory = "grammar" | "vocabulary" | "reading" | "choukai" | "kanji";
export type Text2 = { id: string; en: string };

export type JftExample = { ja: string; kana: string } & Text2;
export type JftQuestion = { q: string; options: string[]; answer: number; explain: Text2 };
export type JftWord = { ja: string; kana: string; romaji: string } & Text2;

export type GrammarLesson = {
  kind: "grammar";
  pattern: string;
  /** Nama pola yang sama di kelas Grammar JLPT. Video Sensei pola itu ikut dipakai di pelajaran ini (docs/188). */
  same?: string[];
  title: Text2;
  explain: Text2;
  examples: JftExample[];
  quiz: JftQuestion[];
};
export type VocabLesson = { kind: "vocabulary"; theme: string; title: Text2; words: JftWord[] };
export type ReadingLesson = { kind: "reading"; label: string; title: Text2; text: string[]; translation: Text2; quiz: JftQuestion[] };
export type KanjiLesson = { kind: "kanji"; title: Text2; chars: string[] };
export type JftLessonBody = GrammarLesson | VocabLesson | ReadingLesson | KanjiLesson;
export type JftLesson = {
  id: string;
  number: number;
  body: JftLessonBody;
  /** Kunci pembahasan bila materinya ada di database, bukan di file ini. */
  explain?: string;
  /** Kunci pola kelas JLPT yang sama: pembahasannya dipakai bila pelajaran ini belum punya sendiri (docs/188). */
  also?: string[];
  /** Label level di papan pembahasan yang dipakai bersama. */
  level?: string;
};
export type JftModule = { id: string; number: number; title: Text2; lessons: JftLesson[] };
export type JftClassDef = {
  id: JftCategory;
  order: number;
  name: string;
  ja: string;
  /** kategori soal di katalog Learning Materials (Question Bank) */
  catalogCategory: "grammar" | "vocabulary" | "reading" | "listening" | "kanji";
  desc: Text2;
  modules: JftModule[];
};

const t2 = (id: string, en: string): Text2 => ({ id, en });
const ex = (ja: string, kana: string, id: string, en: string): JftExample => ({ ja, kana, id, en });
const w = (ja: string, kana: string, romaji: string, id: string, en: string): JftWord => ({ ja, kana, romaji, id, en });
const q = (question: string, options: string[], answer: number, id: string, en: string): JftQuestion => ({ q: question, options, answer, explain: { id, en } });

function lessons<T extends JftLessonBody>(prefix: string, start: number, bodies: T[]): JftLesson[] {
  return bodies.map((body, i) => ({ id: `${prefix}${start + i}`, number: start + i, body }));
}

const GRAMMAR: JftModule[] = [
  {
    id: "g-m1",
    number: 1,
    title: t2("Dasar Kalimat", "Sentence Basics"),
    lessons: lessons("g", 1, [
      {
        kind: "grammar",
        pattern: "～は～です",
        title: t2("Kalimat benda: A wa B desu", "Noun sentences: A wa B desu"),
        explain: t2(
          "Pola paling dasar untuk memperkenalkan diri atau menjelaskan sesuatu. Partikel は (dibaca \"wa\") menandai topik, です membuat kalimat sopan. Bentuk negatifnya ～ではありません.",
          "The most basic pattern to introduce yourself or describe something. The particle は (read \"wa\") marks the topic and です makes the sentence polite. The negative form is ～ではありません.",
        ),
        examples: [
          ex("わたしはアニです。", "わたしは アニです。", "Saya Ani.", "I am Ani."),
          ex("わたしはインドネシア人です。", "わたしは インドネシアじんです。", "Saya orang Indonesia.", "I am Indonesian."),
          ex("これは本です。", "これは ほんです。", "Ini buku.", "This is a book."),
          ex("田中さんは学生ではありません。", "たなかさんは がくせいでは ありません。", "Tanaka bukan pelajar.", "Mr./Ms. Tanaka is not a student."),
        ],
        quiz: [
          q("わたし（　）アニです。", ["は", "を", "に", "で"], 0, "Topik kalimat ditandai partikel は.", "The topic is marked with は."),
          q("これは ほん（　）。", ["です", "ます", "たい", "ください"], 0, "Kalimat benda yang sopan diakhiri です.", "A polite noun sentence ends with です."),
          q("田中さんは 学生（　）。(bukan / not)", ["ではありません", "ません", "たくないです", "でした"], 0, "Negatif kalimat benda: ではありません.", "The negative of a noun sentence is ではありません."),
        ],
      },
      {
        kind: "grammar",
        pattern: "～ます／～ません",
        title: t2("Kata kerja bentuk sopan", "Polite verb forms"),
        explain: t2(
          "Bentuk ～ます dipakai untuk kegiatan sehari-hari dan masa depan, ～ません untuk negatif. Bentuk lampaunya ～ました dan ～ませんでした.",
          "The ～ます form is used for habits and future actions, ～ません for the negative. Past forms are ～ました and ～ませんでした.",
        ),
        examples: [
          ex("毎朝6時に起きます。", "まいあさ ろくじに おきます。", "Setiap pagi saya bangun jam 6.", "I get up at 6 every morning."),
          ex("日曜日は働きません。", "にちようびは はたらきません。", "Hari Minggu saya tidak bekerja.", "I don't work on Sundays."),
          ex("きのう、日本語を勉強しました。", "きのう、にほんごを べんきょうしました。", "Kemarin saya belajar bahasa Jepang.", "I studied Japanese yesterday."),
        ],
        quiz: [
          q("まいあさ コーヒーを（　）。", ["のみます", "のみ", "のみたい", "のんで"], 0, "Kebiasaan sehari-hari memakai ～ます.", "Daily habits use ～ます."),
          q("にちようびは はたらき（　）。(tidak / not)", ["ません", "ました", "たいです", "てください"], 0, "Negatif bentuk sopan: ～ません.", "Polite negative: ～ません."),
          q("きのう、えいがを（　）。", ["みました", "みます", "みません", "みたい"], 0, "Kejadian kemarin memakai bentuk lampau ～ました.", "Yesterday's action uses the past form ～ました."),
        ],
      },
    ]),
  },
  {
    id: "g-m2",
    number: 2,
    title: t2("Pola Kalimat", "Sentence Patterns"),
    lessons: lessons("g", 3, [
      {
        kind: "grammar",
        pattern: "～たいです",
        same: ["～たい", "～たいです"],
        title: t2("Menyatakan keinginan", "Expressing wishes"),
        explain: t2(
          "Kata kerja bentuk ます tanpa ます ditambah たいです berarti \"ingin ...\". Contoh: いきます → いきたいです. Negatifnya ～たくないです.",
          "Take the ます-stem and add たいです to say \"want to ...\". Example: いきます → いきたいです. The negative is ～たくないです.",
        ),
        examples: [
          ex("日本へ行きたいです。", "にほんへ いきたいです。", "Saya ingin pergi ke Jepang.", "I want to go to Japan."),
          ex("日本で働きたいです。", "にほんで はたらきたいです。", "Saya ingin bekerja di Jepang.", "I want to work in Japan."),
          ex("今日は何も食べたくないです。", "きょうは なにも たべたくないです。", "Hari ini saya tidak ingin makan apa-apa.", "I don't want to eat anything today."),
        ],
        quiz: [
          q("すしを（　）です。", ["たべたい", "たべます", "たべて", "たべない"], 0, "Keinginan: bentuk ます tanpa ます + たいです.", "Wish: ます-stem + たいです."),
          q("にほんで（　）たいです。", ["はたらき", "はたらきます", "はたらいて", "はたらく"], 0, "はたらきます → はたらき + たいです.", "はたらきます → はたらき + たいです."),
          q("きょうは なにも のみ（　）。(tidak ingin / don't want)", ["たくないです", "たいです", "ません", "てください"], 0, "Negatif keinginan: ～たくないです.", "Negative wish: ～たくないです."),
        ],
      },
      {
        kind: "grammar",
        pattern: "～てください",
        same: ["～てください"],
        title: t2("Meminta dengan sopan", "Polite requests"),
        explain: t2(
          "Bentuk て kata kerja + ください dipakai untuk meminta atau memberi instruksi dengan sopan. Pola ini sering muncul di tempat kerja dan papan petunjuk.",
          "The て-form of a verb + ください makes a polite request or instruction. It appears often at work and on signs.",
        ),
        examples: [
          ex("ここに名前を書いてください。", "ここに なまえを かいてください。", "Tolong tulis nama di sini.", "Please write your name here."),
          ex("ちょっと待ってください。", "ちょっと まってください。", "Tolong tunggu sebentar.", "Please wait a moment."),
          ex("もう一度言ってください。", "もう いちど いってください。", "Tolong ucapkan sekali lagi.", "Please say it once more."),
        ],
        quiz: [
          q("ここに なまえを（　）ください。", ["かいて", "かきます", "かきたい", "かく"], 0, "かきます → かいて + ください.", "かきます → かいて + ください."),
          q("ちょっと（　）ください。", ["まって", "まちます", "まち", "まつ"], 0, "まちます → まって + ください.", "まちます → まって + ください."),
          q("ドアを（　）ください。(tutup / close)", ["しめて", "しめます", "しめたい", "しめない"], 0, "しめます → しめて + ください.", "しめます → しめて + ください."),
        ],
      },
      {
        kind: "grammar",
        pattern: "～てもいいですか",
        same: ["～てもいいですか", "～てもいいです", "～てもいい"],
        title: t2("Meminta izin", "Asking permission"),
        explain: t2(
          "Bentuk て + もいいですか dipakai untuk bertanya apakah boleh melakukan sesuatu. Jawaban: はい、いいですよ (boleh) atau すみません、ちょっと… (menolak halus).",
          "The て-form + もいいですか asks for permission. Answers: はい、いいですよ (yes) or すみません、ちょっと… (a soft no).",
        ),
        examples: [
          ex("ここで写真を撮ってもいいですか。", "ここで しゃしんを とってもいいですか。", "Bolehkah saya memotret di sini?", "May I take a photo here?"),
          ex("窓を開けてもいいですか。", "まどを あけてもいいですか。", "Bolehkah saya membuka jendela?", "May I open the window?"),
          ex("はい、いいですよ。", "はい、いいですよ。", "Ya, boleh.", "Yes, go ahead."),
        ],
        quiz: [
          q("ここで しゃしんを（　）もいいですか。", ["とって", "とります", "とりたい", "とる"], 0, "Izin: bentuk て + もいいですか.", "Permission: て-form + もいいですか."),
          q("まどを あけ（　）。(boleh? / may I?)", ["てもいいですか", "てください", "たいです", "ません"], 0, "Bertanya izin memakai ～てもいいですか.", "Asking permission uses ～てもいいですか."),
        ],
      },
      {
        kind: "grammar",
        pattern: "～てはいけません",
        same: ["～てはいけない", "～てはいけません"],
        title: t2("Larangan", "Prohibitions"),
        explain: t2(
          "Bentuk て + はいけません berarti \"tidak boleh ...\". Pola ini dipakai untuk aturan di tempat kerja, asrama, dan fasilitas umum.",
          "The て-form + はいけません means \"must not ...\". It is used for rules at work, in dormitories and public places.",
        ),
        examples: [
          ex("ここでたばこを吸ってはいけません。", "ここで たばこを すってはいけません。", "Dilarang merokok di sini.", "You must not smoke here."),
          ex("工場の中で写真を撮ってはいけません。", "こうじょうの なかで しゃしんを とってはいけません。", "Dilarang memotret di dalam pabrik.", "You must not take photos inside the factory."),
          ex("ここに車を止めてはいけません。", "ここに くるまを とめてはいけません。", "Dilarang parkir mobil di sini.", "You must not park your car here."),
        ],
        quiz: [
          q("ここで たばこを（　）はいけません。", ["すって", "すいます", "すいたい", "すう"], 0, "すいます → すって + はいけません.", "すいます → すって + はいけません."),
          q("「ここで しゃしんを とってはいけません」の いみは？", ["Dilarang memotret di sini", "Silakan memotret di sini", "Saya ingin memotret di sini", "Tolong potret saya"], 0, "～てはいけません = larangan.", "～てはいけません = prohibition."),
        ],
      },
    ]),
  },
  {
    id: "g-m3",
    number: 3,
    title: t2("Partikel", "Particles"),
    lessons: lessons("g", 7, [
      {
        kind: "grammar",
        pattern: "を・に・で",
        title: t2("Partikel を, に, dan で", "Particles を, に and で"),
        explain: t2(
          "を menandai objek kegiatan. に menandai waktu tertentu, tujuan, atau tempat keberadaan. で menandai tempat terjadinya kegiatan atau alat yang dipakai.",
          "を marks the object of an action. に marks a specific time, a destination or a place of existence. で marks where an action happens or the means used.",
        ),
        examples: [
          ex("パンを食べます。", "パンを たべます。", "Saya makan roti.", "I eat bread."),
          ex("7時に会社へ行きます。", "しちじに かいしゃへ いきます。", "Saya pergi ke kantor jam 7.", "I go to the office at 7."),
          ex("スーパーで野菜を買います。", "スーパーで やさいを かいます。", "Saya membeli sayur di supermarket.", "I buy vegetables at the supermarket."),
          ex("バスで駅へ行きます。", "バスで えきへ いきます。", "Saya pergi ke stasiun naik bus.", "I go to the station by bus."),
        ],
        quiz: [
          q("スーパー（　）やさいを かいます。", ["で", "を", "に", "は"], 0, "Tempat kegiatan ditandai で.", "The place of an action takes で."),
          q("しちじ（　）おきます。", ["に", "で", "を", "が"], 0, "Waktu tertentu ditandai に.", "A specific time takes に."),
          q("みず（　）のみます。", ["を", "に", "で", "へ"], 0, "Objek kegiatan ditandai を.", "The object takes を."),
          q("バス（　）えきへ いきます。", ["で", "を", "が", "と"], 0, "Alat atau kendaraan ditandai で.", "The means of transport takes で."),
        ],
      },
      {
        kind: "grammar",
        pattern: "へ・と・から・まで",
        title: t2("Partikel へ, と, から, dan まで", "Particles へ, と, から and まで"),
        explain: t2(
          "へ (dibaca \"e\") menandai arah tujuan. と berarti \"bersama\". から berarti \"dari\" dan まで berarti \"sampai\", untuk waktu maupun tempat.",
          "へ (read \"e\") marks direction. と means \"with\". から means \"from\" and まで means \"until / to\", for both time and place.",
        ),
        examples: [
          ex("友だちと東京へ行きます。", "ともだちと とうきょうへ いきます。", "Saya pergi ke Tokyo bersama teman.", "I go to Tokyo with a friend."),
          ex("仕事は9時から5時までです。", "しごとは くじから ごじまでです。", "Kerja dari jam 9 sampai jam 5.", "Work is from 9 to 5."),
          ex("家から駅まで歩きます。", "いえから えきまで あるきます。", "Saya berjalan dari rumah sampai stasiun.", "I walk from home to the station."),
        ],
        quiz: [
          q("しごとは くじ（　）ごじまでです。", ["から", "まで", "と", "へ"], 0, "\"Dari\" = から.", "\"From\" = から."),
          q("ともだち（　）えいがを みます。", ["と", "を", "で", "から"], 0, "\"Bersama\" = と.", "\"With\" = と."),
          q("いえから えき（　）あるきます。", ["まで", "から", "に", "を"], 0, "\"Sampai\" = まで.", "\"Until / to\" = まで."),
        ],
      },
    ]),
  },
];

const VOCABULARY: JftModule[] = [
  {
    id: "v-m1",
    number: 1,
    title: t2("Kehidupan Sehari-hari", "Daily Life"),
    lessons: lessons("v", 1, [
      {
        kind: "vocabulary",
        theme: "かいもの",
        title: t2("Makanan dan belanja", "Food and shopping"),
        words: [
          w("野菜", "やさい", "yasai", "sayur", "vegetable"),
          w("肉", "にく", "niku", "daging", "meat"),
          w("魚", "さかな", "sakana", "ikan", "fish"),
          w("値段", "ねだん", "nedan", "harga", "price"),
          w("安い", "やすい", "yasui", "murah", "cheap"),
          w("高い", "たかい", "takai", "mahal / tinggi", "expensive / tall"),
          w("袋", "ふくろ", "fukuro", "kantong", "bag"),
          w("レジ", "レジ", "reji", "kasir", "cash register"),
        ],
      },
    ]),
  },
  {
    id: "v-m2",
    number: 2,
    title: t2("Pekerjaan", "Work"),
    lessons: lessons("v", 2, [
      {
        kind: "vocabulary",
        theme: "しごと",
        title: t2("Profesi", "Occupations"),
        words: [
          w("会社員", "かいしゃいん", "kaishain", "karyawan perusahaan", "company employee"),
          w("医者", "いしゃ", "isha", "dokter", "doctor"),
          w("看護師", "かんごし", "kangoshi", "perawat", "nurse"),
          w("介護士", "かいごし", "kaigoshi", "perawat lansia", "care worker"),
          w("店員", "てんいん", "ten'in", "pegawai toko", "shop clerk"),
          w("運転手", "うんてんしゅ", "untenshu", "sopir", "driver"),
          w("先生", "せんせい", "sensei", "guru", "teacher"),
          w("学生", "がくせい", "gakusei", "pelajar", "student"),
        ],
      },
      {
        kind: "vocabulary",
        theme: "しょくば",
        title: t2("Di tempat kerja", "At the workplace"),
        words: [
          w("仕事", "しごと", "shigoto", "pekerjaan", "work / job"),
          w("休み", "やすみ", "yasumi", "libur / istirahat", "day off / break"),
          w("給料", "きゅうりょう", "kyuuryou", "gaji", "salary"),
          w("会議", "かいぎ", "kaigi", "rapat", "meeting"),
          w("遅刻", "ちこく", "chikoku", "terlambat", "being late"),
          w("残業", "ざんぎょう", "zangyou", "lembur", "overtime"),
          w("制服", "せいふく", "seifuku", "seragam", "uniform"),
          w("安全", "あんぜん", "anzen", "aman / keselamatan", "safety"),
        ],
      },
    ]),
  },
  {
    id: "v-m3",
    number: 3,
    title: t2("Transportasi & Fasilitas Umum", "Transport & Public Facilities"),
    lessons: lessons("v", 4, [
      {
        kind: "vocabulary",
        theme: "こうつう",
        title: t2("Transportasi", "Transport"),
        words: [
          w("電車", "でんしゃ", "densha", "kereta", "train"),
          w("駅", "えき", "eki", "stasiun", "station"),
          w("切符", "きっぷ", "kippu", "tiket", "ticket"),
          w("自転車", "じてんしゃ", "jitensha", "sepeda", "bicycle"),
          w("乗り換え", "のりかえ", "norikae", "pindah kendaraan", "transfer"),
          w("出口", "でぐち", "deguchi", "pintu keluar", "exit"),
          w("入口", "いりぐち", "iriguchi", "pintu masuk", "entrance"),
          w("バス", "バス", "basu", "bus", "bus"),
        ],
      },
      {
        kind: "vocabulary",
        theme: "しせつ",
        title: t2("Fasilitas umum", "Public facilities"),
        words: [
          w("病院", "びょういん", "byouin", "rumah sakit", "hospital"),
          w("郵便局", "ゆうびんきょく", "yuubinkyoku", "kantor pos", "post office"),
          w("銀行", "ぎんこう", "ginkou", "bank", "bank"),
          w("市役所", "しやくしょ", "shiyakusho", "kantor pemerintah kota", "city hall"),
          w("図書館", "としょかん", "toshokan", "perpustakaan", "library"),
          w("交番", "こうばん", "kouban", "pos polisi", "police box"),
          w("薬局", "やっきょく", "yakkyoku", "apotek", "pharmacy"),
          w("コンビニ", "コンビニ", "konbini", "minimarket", "convenience store"),
        ],
      },
    ]),
  },
];

const READING: JftModule[] = [
  {
    id: "r-m1",
    number: 1,
    title: t2("Teks Pendek", "Short Texts"),
    lessons: lessons("r", 1, [
      {
        kind: "reading",
        label: "お知らせ",
        title: t2("Pengumuman perpustakaan", "Library notice"),
        text: ["図書館からのお知らせ", "8月15日から8月17日まで、図書館はお休みです。", "8月18日から、いつもどおり開きます。"],
        translation: t2(
          "Pengumuman dari perpustakaan: dari 15 sampai 17 Agustus perpustakaan libur. Mulai 18 Agustus buka seperti biasa.",
          "Notice from the library: the library is closed from August 15 to 17. From August 18 it opens as usual.",
        ),
        quiz: [
          q("図書館はいつから開きますか。", ["8月15日", "8月17日", "8月18日", "8月19日"], 2, "いつもどおり開きます = buka seperti biasa, mulai 8月18日.", "いつもどおり開きます = opens as usual, from August 18."),
          q("図書館は何日間休みですか。", ["1日", "2日", "3日", "4日"], 2, "15, 16, 17 Agustus = 3 hari.", "August 15, 16 and 17 = 3 days."),
        ],
      },
      {
        kind: "reading",
        label: "メッセージ",
        title: t2("Pesan dari rekan kerja", "Message from a coworker"),
        text: ["アニさん、すみません。", "今日は電車がおくれていますから、会議に10分ぐらいおくれます。", "先に始めてください。", "田中"],
        translation: t2(
          "Ani, maaf. Hari ini keretanya terlambat, jadi saya akan terlambat sekitar 10 menit ke rapat. Silakan mulai duluan. (Tanaka)",
          "Ani, sorry. The train is delayed today, so I will be about 10 minutes late for the meeting. Please start without me. (Tanaka)",
        ),
        quiz: [
          q("田中さんはどうしておくれますか。", ["電車がおくれているから", "ねぼうしたから", "会議をわすれたから", "びょうきだから"], 0, "電車がおくれていますから = karena keretanya terlambat.", "電車がおくれていますから = because the train is delayed."),
          q("アニさんは何をしますか。", ["田中さんを待つ", "会議を先に始める", "駅へ行く", "会議をやめる"], 1, "先に始めてください = silakan mulai duluan.", "先に始めてください = please start first."),
        ],
      },
    ]),
  },
  {
    id: "r-m2",
    number: 2,
    title: t2("Informasi Publik", "Public Information"),
    lessons: lessons("r", 3, [
      {
        kind: "reading",
        label: "ゴミの出し方",
        title: t2("Aturan membuang sampah", "Garbage rules"),
        text: ["ゴミの出し方", "燃えるゴミ：月曜日と木曜日", "プラスチック：水曜日", "びん・かん：金曜日", "朝8時までに出してください。"],
        translation: t2(
          "Cara membuang sampah. Sampah bakar: Senin dan Kamis. Plastik: Rabu. Botol kaca dan kaleng: Jumat. Keluarkan sebelum jam 8 pagi.",
          "How to put out garbage. Burnable: Monday and Thursday. Plastic: Wednesday. Bottles and cans: Friday. Put it out by 8 a.m.",
        ),
        quiz: [
          q("プラスチックは何曜日に出しますか。", ["月曜日", "水曜日", "木曜日", "金曜日"], 1, "プラスチック：水曜日 (Rabu).", "プラスチック：水曜日 (Wednesday)."),
          q("ゴミは何時までに出しますか。", ["朝7時", "朝8時", "朝9時", "夜8時"], 1, "朝8時までに = paling lambat jam 8 pagi.", "朝8時までに = by 8 a.m."),
        ],
      },
      {
        kind: "reading",
        label: "店の案内",
        title: t2("Papan informasi toko", "Shop information sign"),
        text: ["営業時間　10:00～20:00", "定休日　毎週火曜日"],
        translation: t2("Jam buka: 10.00 sampai 20.00. Hari libur tetap: setiap hari Selasa.", "Opening hours: 10:00 to 20:00. Regular holiday: every Tuesday."),
        quiz: [
          q("この店が休みの日はいつですか。", ["月曜日", "火曜日", "水曜日", "日曜日"], 1, "定休日 = hari libur tetap, 毎週火曜日 = setiap Selasa.", "定休日 = regular holiday, 毎週火曜日 = every Tuesday."),
          q("午後9時にこの店で買い物ができますか。", ["はい、できます", "いいえ、できません"], 1, "Toko tutup jam 20.00, jadi jam 21.00 sudah tutup.", "The shop closes at 20:00, so it is closed at 21:00."),
        ],
      },
    ]),
  },
];

const KANJI: JftModule[] = [
  {
    id: "k-m1",
    number: 1,
    title: t2("Kanji Dasar", "Basic Kanji"),
    lessons: lessons("k", 1, [
      { kind: "kanji", title: t2("Orang dan ukuran", "People and size"), chars: ["人", "日", "本", "大", "小"] },
      { kind: "kanji", title: t2("Angka", "Numbers"), chars: ["一", "二", "三", "十", "百"] },
    ]),
  },
  {
    id: "k-m2",
    number: 2,
    title: t2("Kehidupan Sehari-hari", "Daily Life"),
    lessons: lessons("k", 3, [
      { kind: "kanji", title: t2("Hari dalam seminggu", "Days of the week"), chars: ["月", "火", "水", "木", "金", "土"] },
      { kind: "kanji", title: t2("Alam dan tubuh", "Nature and body"), chars: ["山", "川", "田", "口", "目"] },
    ]),
  },
  {
    id: "k-m3",
    number: 3,
    title: t2("Tempat Umum", "Public Places"),
    lessons: lessons("k", 5, [{ kind: "kanji", title: t2("Kanji di tempat umum", "Kanji in public places"), chars: ["駅", "店", "出", "入", "休"] }]),
  },
];

const CHOUKAI: JftModule[] = [
  { id: "c-m1", number: 1, title: t2("Percakapan", "Conversations"), lessons: [] },
  { id: "c-m2", number: 2, title: t2("Instruksi", "Instructions"), lessons: [] },
  { id: "c-m3", number: 3, title: t2("Pengumuman", "Announcements"), lessons: [] },
];

export const JFT_CLASSES: JftClassDef[] = [
  {
    id: "grammar",
    order: 1,
    name: "Grammar JFT",
    ja: "文法",
    catalogCategory: "grammar",
    desc: t2("Pola tata bahasa, partikel, struktur kalimat, dan ekspresi sehari-hari.", "Grammar patterns, particles, sentence structure and everyday expressions."),
    modules: GRAMMAR,
  },
  {
    id: "vocabulary",
    order: 2,
    name: "Vocabulary JFT",
    ja: "語彙",
    catalogCategory: "vocabulary",
    desc: t2("Kosakata bertema kehidupan, pekerjaan, fasilitas umum, dan komunikasi.", "Themed vocabulary for daily life, work, public facilities and communication."),
    modules: VOCABULARY,
  },
  {
    id: "reading",
    order: 3,
    name: "Reading JFT",
    ja: "読解",
    catalogCategory: "reading",
    desc: t2("Membaca pengumuman, informasi, pesan, dan instruksi dalam bahasa Jepang.", "Reading notices, information, messages and instructions in Japanese."),
    modules: READING,
  },
  {
    id: "choukai",
    order: 4,
    name: "Choukai JFT",
    ja: "聴解",
    catalogCategory: "listening",
    desc: t2("Mendengar percakapan, instruksi, dan pengumuman dalam situasi sehari-hari.", "Listening to conversations, instructions and announcements in daily situations."),
    modules: CHOUKAI,
  },
  {
    id: "kanji",
    order: 5,
    name: "Kanji JFT",
    ja: "漢字",
    catalogCategory: "kanji",
    desc: t2("Kanji dasar yang sering ditemukan dalam kehidupan sehari-hari dan JFT.", "Basic kanji often seen in daily life and on the JFT."),
    modules: KANJI,
  },
];

export const JFT_CATEGORIES = JFT_CLASSES.map((c) => c.id);
export const jftClass = (id: string) => JFT_CLASSES.find((c) => c.id === id) ?? null;
export const classLessons = (c: JftClassDef) => c.modules.flatMap((m) => m.lessons);
export const JFT_TOTAL_LESSONS = JFT_CLASSES.reduce((n, c) => n + classLessons(c).length, 0);

/** Pertemuan dari id di URL, atau pertemuan pertama kelas itu. null bila kelas belum punya pertemuan. */
export function findJftLesson(c: JftClassDef, id: string | null) {
  for (const m of c.modules) {
    const l = m.lessons.find((x) => x.id === id);
    if (l) return { module: m, lesson: l };
  }
  const m = c.modules.find((x) => x.lessons.length);
  return m ? { module: m, lesson: m.lessons[0] } : null;
}

/** Nama pola tanpa tanda ～ dan spasi, untuk mencocokkan pelajaran JFT dengan pola kelas JLPT. */
export const barePattern = (s: string) => s.normalize("NFKC").replace(/[~～〜\s]/g, "").toLowerCase();
/** Label level di papan pembahasan kelas JFT. Kesetaraan dengan level JLPT hanya perkiraan. */
export const jftLevelLabel = (jlptLevel: number) => (jlptLevel === 5 ? "JFT A1" : "JFT A2");

export const pick = (x: Text2, locale: string) => (locale === "id" ? x.id : x.en);
