/**
 * Bacaan bertingkat di kelas Reading Master Class (docs/115). Teks dan latihannya ditulis MANABI dengan bantuan AI, kecuali
 * n1-1 (tiga kalimat berita Wikinews yang tidak diubah, sumbernya ditampilkan). Level adalah perkiraan.
 *
 * Kata yang bisa ditekan di langkah Kata tunjuk ditandai di dalam teks: [kata] = pilihan, [*kata] = jawaban, {kata} = yang ditanyakan.
 */
import { DOKKAI_NEWS } from "@/lib/dokkai-news";
import type { AuthLocale } from "@/lib/i18n/auth-i18n";

/** Indonesia, Inggris, Jepang. */
export type Tri = [id: string, en: string, ja: string];
/** Arti kalimat atau kata Jepang. Tampilan berbahasa Jepang memakai yang Inggris, sama dengan kelas Vocabulary. */
export type Meaning = [id: string, en: string];
export const say = (t: Tri, locale: AuthLocale) => t[locale === "id" ? 0 : locale === "en" ? 1 : 2];
export const translate = (t: Meaning, locale: AuthLocale) => t[locale === "id" ? 0 : 1];

export type ReadingLesson = {
  id: string;
  level: number;
  number: number;
  title: string;
  name: Tri;
  /** Satu baris bacaan: teks bertanda, lalu artinya. */
  lines: [marked: string, ...Meaning][];
  words: [word: string, reading: string, ...Meaning][];
  point: { ask: Tri; hint: Tri; why: Tri };
  /** Isi bacaan sesuai urutannya. */
  events: Tri[];
  /** Judul yang mungkin, yang pertama selalu benar. Urutan tampilnya diacak di layar. */
  titles: [ja: string, ...Meaning][];
  gist: Tri;
  quiz: { ask: string; options: string[]; answer: number; why: Tri }[];
  source?: (typeof DOKKAI_NEWS)[number]["source"];
  /** Pertemuan dari buku 読解 (docs/161): isinya dari paket buku, soalnya membawa bacaannya sendiri, cara baca ditulis 学{がく}せい. */
  book?: { n: number; week: number; goal: string; ruby: string[]; items: { passage: string; ask: string; options: string[]; answer: number; why: string }[] };
};

const L: Omit<ReadingLesson, "id" | "level" | "number">[][] = [
  // N5
  [
    {
      title: "ゴミの日",
      name: ["Jadwal sampah", "Garbage schedule", "ゴミの日"],
      lines: [
        ["月曜日と[木曜日]　もえる[*ゴミ]", "Senin dan Kamis, sampah yang bisa dibakar.", "Monday and Thursday, burnable garbage."],
        ["[水曜日]　びん・かん", "Rabu, botol kaca dan kaleng.", "Wednesday, glass bottles and cans."],
        ["金曜日　ペットボトル", "Jumat, botol plastik.", "Friday, plastic bottles."],
        ["[朝]八時までに{出してください}。", "Keluarkan paling lambat jam delapan pagi.", "Please put it out by eight in the morning."],
      ],
      words: [["ゴミ", "ごみ", "sampah", "garbage"], ["朝", "あさ", "pagi", "morning"], ["水曜日", "すいようび", "hari Rabu", "Wednesday"], ["八時", "はちじ", "jam delapan", "eight o'clock"]],
      point: {
        ask: ["Baris terakhir bilang 出してください. Apa yang harus dikeluarkan? Tekan katanya.", "The last line says 出してください. What should you put out? Press the word.", "最後の行に「出してください」とあります。何を出しますか。言葉を押してください。"],
        hint: ["Kata itu menunjukkan waktu, bukan bendanya. Cari benda yang dibuang.", "That word tells you when, not what. Look for the thing you throw away.", "それは時を表す言葉です。捨てる物を探しましょう。"],
        why: ["Benar. Bendanya tidak ditulis lagi karena sudah jelas dari judul dan baris di atasnya.", "Right. The object is left out because the title and the lines above already make it clear.", "正解です。題と上の行を見ればわかるので、もう一度書いてありません。"],
      },
      events: [
        ["Hari untuk sampah yang bisa dibakar", "Days for burnable garbage", "もえるゴミの日"],
        ["Hari untuk botol kaca dan kaleng", "Day for glass bottles and cans", "びんとかんの日"],
        ["Hari untuk botol plastik", "Day for plastic bottles", "ペットボトルの日"],
        ["Batas jam mengeluarkan sampah", "The time garbage must be out", "ゴミを出す時間"],
      ],
      titles: [["ゴミを出す日と時間", "hari dan jam mengeluarkan sampah", "when to put out the garbage"], ["ペットボトルのお茶", "teh dalam botol plastik", "tea in plastic bottles"], ["一週間の天気", "cuaca selama satu minggu", "the weather this week"]],
      gist: ["Benar. Isinya hanya hari dan jam untuk mengeluarkan sampah.", "Right. It only lists the days and the time for putting out garbage.", "正解です。書いてあるのは、ゴミを出す日と時間だけです。"],
      quiz: [
        { ask: "水曜日は　何を　出しますか。", options: ["もえるゴミ", "びんと　かん", "ペットボトル", "何も　出しません"], answer: 1, why: ["Di baris 水曜日 tertulis びん・かん, artinya botol kaca dan kaleng.", "The 水曜日 line says びん・かん, glass bottles and cans.", "水曜日の行に「びん・かん」とあります。"] },
        { ask: "何時までに　出しますか。", options: ["朝　七時", "朝　八時", "夜　七時", "夜　八時"], answer: 1, why: ["朝八時までに berarti paling lambat jam delapan pagi.", "朝八時までに means by eight in the morning.", "「朝八時までに」と書いてあります。"] },
      ],
    },
    {
      title: "わたしの　朝",
      name: ["Pagi saya", "My morning", "わたしの朝"],
      lines: [
        ["[*わたし]は　毎朝　七時に　おきます。", "Saya bangun jam tujuh setiap pagi.", "I get up at seven every morning."],
        ["[パン]を　食べて、八時に　[学校]へ　行きます。", "Saya makan roti, lalu berangkat ke sekolah jam delapan.", "I eat bread and go to school at eight."],
        ["でも、日曜日は　九時に　{おきます}。", "Tetapi, hari Minggu saya bangun jam sembilan.", "But on Sundays I get up at nine."],
        ["午後、[友だち]と　公園で　サッカーを　します。", "Siang harinya saya main sepak bola dengan teman di taman.", "In the afternoon I play soccer with a friend in the park."],
      ],
      words: [["毎朝", "まいあさ", "setiap pagi", "every morning"], ["日曜日", "にちようび", "hari Minggu", "Sunday"], ["午後", "ごご", "siang, sesudah jam dua belas", "afternoon"], ["公園", "こうえん", "taman", "park"]],
      point: {
        ask: ["Siapa yang おきます jam sembilan? Orangnya tidak ditulis di kalimat itu. Tekan katanya.", "Who おきます at nine? That sentence does not say. Press the word.", "九時に「おきます」のは　だれですか。その文には書いてありません。言葉を押してください。"],
        hint: ["Bukan itu. Dalam bahasa Jepang, orang yang sama tidak disebut dua kali. Lihat awal cerita.", "Not that one. Japanese does not repeat the same person twice. Look at the beginning.", "ちがいます。日本語では、同じ人を何度も書きません。はじめの文を見ましょう。"],
        why: ["Benar. Orangnya masih わたし, jadi tidak perlu ditulis lagi.", "Right. It is still わたし, so it does not need to be written again.", "正解です。「わたし」のままなので、もう書きません。"],
      },
      events: [
        ["Jam bangun di hari biasa", "When the writer usually gets up", "ふだん起きる時間"],
        ["Sarapan, lalu berangkat ke sekolah", "Breakfast, then off to school", "朝ごはんを食べて、学校へ行くこと"],
        ["Jam bangun di hari Minggu", "When the writer gets up on Sunday", "日曜日に起きる時間"],
        ["Main sepak bola dengan teman", "Playing soccer with a friend", "友だちとサッカーをすること"],
      ],
      titles: [["わたしの　毎日と　日曜日", "hari biasa dan hari Minggu saya", "my weekdays and my Sunday"], ["おいしい　パンの　店", "toko roti yang enak", "a good bakery"], ["学校の　先生", "guru di sekolah", "my school teacher"]],
      gist: ["Benar. Ceritanya membandingkan hari biasa dengan hari Minggu.", "Right. The text compares ordinary days with Sunday.", "正解です。ふだんの日と日曜日のことが書いてあります。"],
      quiz: [
        { ask: "日曜日は　何時に　おきますか。", options: ["七時", "八時", "九時", "十時"], answer: 2, why: ["Kata でも memberi tanda bahwa hari Minggu berbeda. Jawabannya ada setelah kata itu.", "でも signals that Sunday is different. The answer comes right after it.", "「でも」のあとに、日曜日のことが書いてあります。"] },
        { ask: "日曜日の　午後、何を　しますか。", options: ["サッカーを　します", "パンを　食べます", "学校へ　行きます", "本を　読みます"], answer: 0, why: ["Kalimat terakhir menulis 公園でサッカーをします, main sepak bola di taman.", "The last sentence says 公園でサッカーをします, playing soccer in the park.", "最後の文に「公園でサッカーをします」とあります。"] },
      ],
    },
    {
      title: "図書館からの　お知らせ",
      name: ["Pengumuman perpustakaan", "Library notice", "図書館のお知らせ"],
      lines: [
        ["来月から、[水曜日]は　休みです。", "Mulai bulan depan, hari Rabu libur.", "From next month we are closed on Wednesdays."],
        ["土曜日と　日曜日は、[五時]に　閉まります。", "Hari Sabtu dan Minggu tutup jam lima.", "On Saturdays and Sundays we close at five."],
        ["[*本]は　二週間　借りることが　できます。", "Buku bisa dipinjam selama dua minggu.", "You can borrow books for two weeks."],
        ["{返す}　ときは、[入口]の　箱に　入れてください。", "Saat mengembalikan, masukkan ke kotak di pintu masuk.", "When you return them, please put them in the box at the entrance."],
      ],
      words: [["来月", "らいげつ", "bulan depan", "next month"], ["休み", "やすみ", "libur", "closed, a day off"], ["借りる", "かりる", "meminjam", "to borrow"], ["返す", "かえす", "mengembalikan", "to return something"]],
      point: {
        ask: ["Kalimat terakhir memakai 返す. Apa yang dikembalikan? Tekan katanya.", "The last sentence uses 返す. What is returned? Press the word.", "最後の文の「返す」は、何を返すのですか。言葉を押してください。"],
        hint: ["Bukan itu. Cari benda yang bisa dipinjam.", "Not that one. Look for the thing you can borrow.", "ちがいます。借りることができる物を探しましょう。"],
        why: ["Benar. Yang dipinjam adalah 本, jadi yang dikembalikan juga 本.", "Right. You borrow 本, so 本 is also what you return.", "正解です。借りるのも返すのも「本」です。"],
      },
      events: [
        ["Hari libur yang baru", "The new closing day", "新しい休みの日"],
        ["Jam tutup di akhir pekan", "Closing time on weekends", "土曜日と日曜日に閉まる時間"],
        ["Lama meminjam buku", "How long you can borrow books", "本を借りることができる期間"],
        ["Cara mengembalikan buku", "How to return books", "本の返し方"],
      ],
      titles: [["図書館を　使う　人への　お知らせ", "pengumuman untuk pengguna perpustakaan", "a notice for library users"], ["新しい　本の　名前", "judul buku baru", "titles of new books"], ["日曜日の　買い物", "belanja di hari Minggu", "Sunday shopping"]],
      gist: ["Benar. Semua barisnya memberi tahu cara memakai perpustakaan.", "Right. Every line tells you how to use the library.", "正解です。どの文も、図書館の使い方を知らせています。"],
      quiz: [
        { ask: "来月、図書館に　行くことが　できない日は　いつですか。", options: ["土曜日", "日曜日", "水曜日", "月曜日"], answer: 2, why: ["休み berarti libur. Sabtu dan Minggu tetap buka sampai jam lima.", "休み means closed. On Saturday and Sunday it is open until five.", "「水曜日は休み」とあります。土曜日と日曜日は五時まで開いています。"] },
        { ask: "本は　どのくらい　借りることが　できますか。", options: ["一週間", "二週間", "三週間", "一か月"], answer: 1, why: ["二週間 berarti dua minggu.", "二週間 means two weeks.", "「二週間借りることができます」とあります。"] },
      ],
    },
  ],
  // N4
  [
    {
      title: "荷物のお知らせ",
      name: ["Kartu paket", "Delivery card", "荷物のお知らせ"],
      lines: [
        ["[*荷物]を届けに来ましたが、[お留守]でした。", "Kami datang mengantar paket, tetapi Anda tidak ada di rumah.", "We came to deliver a parcel, but you were not at home."],
        ["荷物は本が一箱です。", "Paketnya satu kotak buku.", "The parcel is one box of books."],
        ["{もう一度届けてほしい}方は、[電話]をください。", "Kalau ingin diantar lagi, silakan telepon.", "If you would like it delivered again, please call us."],
        ["[店]に取りに来る方は、午後八時までに来てください。", "Kalau mau mengambil di toko, datanglah paling lambat jam delapan malam.", "If you are picking it up at the shop, please come by eight in the evening."],
        ["荷物は七日間預かります。", "Paket kami simpan selama tujuh hari.", "We will keep the parcel for seven days."],
      ],
      words: [["荷物", "にもつ", "paket, barang bawaan", "parcel, luggage"], ["届ける", "とどける", "mengantarkan", "to deliver"], ["留守", "るす", "tidak ada di rumah", "being away from home"], ["預かる", "あずかる", "menyimpan titipan", "to keep for someone"]],
      point: {
        ask: ["もう一度届けてほしい, minta diantar lagi. Apa yang diantar? Tekan katanya.", "もう一度届けてほしい means someone wants it delivered again. What is delivered? Press the word.", "「もう一度届けてほしい」とあります。何を届けますか。言葉を押してください。"],
        hint: ["Bukan itu. Lihat benda yang dibawa petugas di kalimat pertama.", "Not that one. Look at what the driver brought in the first sentence.", "ちがいます。はじめの文で、何を持って来たか見ましょう。"],
        why: ["Benar. 荷物 disebut di kalimat pertama, lalu tidak diulang di kalimat ini.", "Right. 荷物 appears in the first sentence and is left out here.", "正解です。はじめの文の「荷物」を、ここでは省いています。"],
      },
      events: [
        ["Petugas datang, tetapi rumahnya kosong", "The driver came, but nobody was home", "届けに来たが、留守だった"],
        ["Cara minta paket diantar lagi", "How to ask for another delivery", "もう一度届けてもらう方法"],
        ["Batas jam mengambil di toko", "The latest time to pick it up at the shop", "店で受け取れる時間"],
        ["Lama paket disimpan", "How long the parcel is kept", "荷物を預かる期間"],
      ],
      titles: [["荷物を受け取る方法", "cara menerima paket", "how to get your parcel"], ["本の選び方", "cara memilih buku", "how to choose a book"], ["新しい店の場所", "lokasi toko baru", "where the new shop is"]],
      gist: ["Benar. Kartu ini menjelaskan cara menerima paket yang belum sampai ke tanganmu.", "Right. The card explains how to receive a parcel you missed.", "正解です。受け取れなかった荷物をどうすればいいか、説明しています。"],
      quiz: [
        { ask: "店へ取りに行く人は、何時までに行きますか。", options: ["午後六時", "午後七時", "午後八時", "午後九時"], answer: 2, why: ["午後八時までに来てください berarti datang paling lambat jam delapan malam.", "午後八時までに来てください means come by eight in the evening.", "「午後八時までに来てください」とあります。"] },
        { ask: "荷物は何日間預かってもらえますか。", options: ["二日間", "三日間", "五日間", "七日間"], answer: 3, why: ["Kalimat terakhir menulis 七日間, tujuh hari.", "The last sentence says 七日間, seven days.", "最後の文に「七日間預かります」とあります。"] },
      ],
    },
    {
      title: "田中さんへ",
      name: ["Catatan di meja", "A note on the desk", "机の上のメモ"],
      lines: [
        ["[田中さん]へ", "Untuk Tanaka,", "To Tanaka,"],
        ["用事があるので、{先に帰ります}。", "Saya ada keperluan, jadi pulang lebih dulu.", "I have something to do, so I am leaving early."],
        ["田中さんに借りた[本]は、[机]の上に置きました。", "Buku yang saya pinjam dari Tanaka sudah saya letakkan di atas meja.", "I left the book I borrowed from you on the desk."],
        ["ありがとうございました。", "Terima kasih banyak.", "Thank you very much."],
        ["[*森]", "Mori", "Mori"],
      ],
      words: [["用事", "ようじ", "keperluan", "something to do"], ["先に", "さきに", "lebih dulu", "ahead of others"], ["机", "つくえ", "meja", "desk"], ["置く", "おく", "meletakkan", "to put, to place"]],
      point: {
        ask: ["Siapa yang 先に帰ります, pulang lebih dulu? Tekan namanya.", "Who is it that 先に帰ります, leaves early? Press the name.", "「先に帰ります」とあります。だれが帰りますか。言葉を押してください。"],
        hint: ["Bukan itu. Orang yang menulis catatan biasanya menaruh namanya di bagian akhir.", "Not that one. The writer of a note usually puts their name at the end.", "ちがいます。メモを書いた人の名前は、たいてい最後にあります。"],
        why: ["Benar. Nama di awal adalah penerima. Nama di akhir, 森, adalah penulisnya.", "Right. The name at the top is the reader. The name at the end, 森, is the writer.", "正解です。はじめの名前は読む人、最後の「森」は書いた人です。"],
      },
      events: [
        ["Penulis pulang karena ada keperluan", "The writer leaves because of an errand", "用事があって帰ること"],
        ["Buku pinjaman sudah diletakkan di meja", "The borrowed book is on the desk", "借りた本を机に置いたこと"],
        ["Ucapan terima kasih", "Words of thanks", "お礼の言葉"],
      ],
      titles: [["先に帰る森さんのメモ", "catatan Mori yang pulang lebih dulu", "a note from Mori, who left early"], ["田中さんの新しい机", "meja baru Tanaka", "Tanaka's new desk"], ["図書館で借りた本", "buku pinjaman dari perpustakaan", "a book from the library"]],
      gist: ["Benar. Mori memberi tahu bahwa ia pulang dulu dan bukunya sudah dikembalikan.", "Right. Mori says they are leaving and the book has been returned.", "正解です。先に帰ることと、本を返したことを伝えています。"],
      quiz: [
        { ask: "森さんは、田中さんの本をどうしましたか。", options: ["家に持って帰りました。", "友だちに貸しました。", "机の上に置きました。", "図書館に返しました。"], answer: 2, why: ["Mori menulis 机の上に置きました, artinya sudah diletakkan di atas meja.", "Mori wrote 机の上に置きました, it is on the desk.", "「机の上に置きました」とあります。"] },
        { ask: "森さんは、どうして先に帰りますか。", options: ["用事があるからです。", "病気だからです。", "雨が降っているからです。", "本を買いたいからです。"], answer: 0, why: ["ので menunjukkan alasan: 用事があるので, karena ada keperluan.", "ので gives the reason: 用事があるので, because of an errand.", "「用事があるので」が理由です。"] },
      ],
    },
    {
      title: "黒いかさ",
      name: ["Payung hitam", "The black umbrella", "黒いかさ"],
      lines: [
        ["きのう、[駅]で黒いかさを拾いました。", "Kemarin saya menemukan payung hitam di stasiun.", "Yesterday I found a black umbrella at the station."],
        ["だれのかさかわからないので、[駅員さん]に渡しました。", "Karena tidak tahu payung siapa, saya menyerahkannya kepada petugas stasiun.", "I did not know whose it was, so I gave it to a station attendant."],
        ["すると、駅員さんは笑って「この[*かさ]は、もう三回目ですよ」と言いました。", "Lalu petugas itu tertawa dan berkata, \"Payung ini sudah yang ketiga kalinya.\"", "The attendant laughed and said, \"This is already the third time for this umbrella.\""],
        ["持ち主は、[雨]がやむと、いつも{それ}を忘れてしまうそうです。", "Katanya, pemiliknya selalu melupakannya setiap kali hujan berhenti.", "Apparently the owner always forgets it when the rain stops."],
      ],
      words: [["拾う", "ひろう", "memungut", "to pick up"], ["渡す", "わたす", "menyerahkan", "to hand over"], ["持ち主", "もちぬし", "pemilik", "owner"], ["忘れる", "わすれる", "lupa", "to forget"]],
      point: {
        ask: ["Kata それ di kalimat terakhir menunjuk ke apa? Tekan katanya di dalam cerita.", "What does それ in the last sentence point to? Press the word in the story.", "最後の文の「それ」は何ですか。話の中の言葉を押してください。"],
        hint: ["Bukan itu. Coba lihat apa yang dilupakan pemiliknya.", "Not that one. Look for what the owner keeps forgetting.", "ちがいます。持ち主が忘れる物は何か、考えましょう。"],
        why: ["Benar. それ menunjuk ke かさ, payung yang disebut di kalimat sebelumnya.", "Right. それ points to かさ, the umbrella in the sentence before.", "正解です。「それ」は、前の文の「かさ」です。"],
      },
      events: [
        ["Seseorang menemukan payung di stasiun", "Someone finds an umbrella at the station", "駅でかさを拾った"],
        ["Payungnya diserahkan kepada petugas", "The umbrella is given to the attendant", "駅員さんにかさを渡した"],
        ["Petugas bilang payung itu sudah tiga kali ditemukan", "The attendant says it has been found three times", "駅員さんが「三回目だ」と言った"],
        ["Penyebabnya: pemiliknya lupa saat hujan berhenti", "The reason: the owner forgets it when the rain stops", "雨がやむと持ち主が忘れる、という理由"],
      ],
      titles: [["いつも忘れられるかさ", "payung yang selalu terlupakan", "the umbrella that is always forgotten"], ["駅員さんの仕事", "pekerjaan petugas stasiun", "the work of a station attendant"], ["雨の日の駅", "stasiun di hari hujan", "the station on a rainy day"]],
      gist: ["Benar. Semua kalimat bercerita tentang payung yang terus tertinggal.", "Right. Every sentence is about an umbrella that keeps getting left behind.", "正解です。どの文も、何度も忘れられるかさの話です。"],
      quiz: [
        { ask: "駅員さんは、このかさを初めて見ましたか。", options: ["はい、初めてです。", "いいえ、三回目です。", "いいえ、二回目です。", "わかりません。"], answer: 1, why: ["Petugas berkata もう三回目ですよ, artinya sudah yang ketiga kalinya.", "The attendant said もう三回目ですよ, already the third time.", "駅員さんは「もう三回目ですよ」と言いました。"] },
        { ask: "持ち主がかさを忘れるのは、いつですか。", options: ["雨が降り始めたとき", "雨がやんだとき", "駅が混んでいるとき", "駅員さんと話すとき"], answer: 1, why: ["雨がやむと berarti setiap kali hujan berhenti.", "雨がやむと means whenever the rain stops.", "「雨がやむと」とあります。"] },
      ],
    },
  ],
  // N3
  [
    {
      title: "お薬の説明",
      name: ["Kertas obat", "Medicine sheet", "薬の説明"],
      lines: [
        ["一日三回、[食後]に一つ飲んでください。", "Minum satu butir tiga kali sehari setelah makan.", "Take one tablet three times a day after meals."],
        ["[*眠くなる]ことがあるので、飲んだ後は車を{運転しないでください}。", "Obat ini bisa membuat mengantuk, jadi jangan menyetir setelah meminumnya.", "It may make you sleepy, so do not drive after taking it."],
        ["[飲み忘れて]も、一度に二回分を飲まないでください。", "Kalau lupa minum, jangan minum dua dosis sekaligus.", "If you miss a dose, do not take two doses at once."],
        ["気になることがあれば、[薬局]に相談してください。", "Kalau ada yang mengkhawatirkan, tanyakan ke apotek.", "If anything worries you, please ask the pharmacy."],
      ],
      words: [["食後", "しょくご", "setelah makan", "after a meal"], ["眠い", "ねむい", "mengantuk", "sleepy"], ["運転", "うんてん", "menyetir", "driving"], ["相談", "そうだん", "konsultasi", "asking for advice"]],
      point: {
        ask: ["Kenapa 運転しないでください, tidak boleh menyetir? Tekan alasannya.", "Why does it say 運転しないでください, do not drive? Press the reason.", "「運転しないでください」とあります。どうしてですか。理由を押してください。"],
        hint: ["Bukan itu. Alasannya ada tepat sebelum kata ので.", "Not that one. The reason comes right before ので.", "ちがいます。理由は「ので」のすぐ前にあります。"],
        why: ["Benar. Kata ので menghubungkan alasan 眠くなる dengan larangan menyetir.", "Right. ので links the reason 眠くなる to the warning about driving.", "正解です。「ので」が、眠くなることと運転の注意をつないでいます。"],
      },
      events: [
        ["Kapan dan berapa banyak obatnya diminum", "When and how much to take", "飲む時間と量"],
        ["Larangan menyetir", "The warning about driving", "運転についての注意"],
        ["Aturan kalau lupa minum", "What to do after missing a dose", "飲み忘れたときの注意"],
        ["Tempat bertanya", "Where to ask questions", "相談できる場所"],
      ],
      titles: [["薬を飲むときの注意", "hal yang perlu diperhatikan saat minum obat", "things to watch when taking the medicine"], ["車の安全な運転", "cara menyetir yang aman", "driving safely"], ["よく眠れる方法", "cara tidur nyenyak", "how to sleep well"]],
      gist: ["Benar. Setiap baris berisi aturan minum obat ini.", "Right. Every line is a rule for taking this medicine.", "正解です。どの文も、この薬の飲み方についての注意です。"],
      quiz: [
        { ask: "この薬を飲んだ後、してはいけないことはどれか。", options: ["水を飲むこと", "車を運転すること", "食事をすること", "薬局に電話すること"], answer: 1, why: ["車を運転しないでください berarti jangan menyetir.", "車を運転しないでください means do not drive.", "「車を運転しないでください」とあります。"] },
        { ask: "薬を飲み忘れたとき、してはいけないことはどれか。", options: ["薬局に相談すること", "次から食後に飲むこと", "一度に二回分を飲むこと", "一つだけ飲むこと"], answer: 2, why: ["一度に二回分を飲まないでください berarti jangan minum dua dosis sekaligus.", "一度に二回分を飲まないでください means do not take two doses at once.", "「一度に二回分を飲まないでください」とあります。"] },
      ],
    },
    {
      title: "スマホの地図",
      name: ["Peta di ponsel", "Maps on my phone", "スマホの地図"],
      lines: [
        ["[スマホ]の[地図]は便利だ。", "Peta di ponsel itu praktis.", "Maps on a phone are convenient."],
        ["しかし、すぐに調べられるようになってから、[*私]は[道]を覚えなくなった。", "Tetapi, sejak semuanya bisa langsung dicari, saya jadi tidak lagi menghafal jalan.", "But ever since I could look things up at once, I stopped remembering the way."],
        ["便利になるほど、{自分}でできることが減っているのかもしれない。", "Mungkin makin praktis sesuatu, makin sedikit yang bisa kita lakukan sendiri.", "Perhaps the more convenient things get, the less we can do by ourselves."],
      ],
      words: [["便利", "べんり", "praktis", "convenient"], ["調べる", "しらべる", "mencari tahu", "to look up"], ["覚える", "おぼえる", "menghafal, mengingat", "to memorise"], ["減る", "へる", "berkurang", "to decrease"]],
      point: {
        ask: ["自分 di kalimat terakhir berangkat dari pengalaman siapa? Tekan katanya.", "Whose experience is behind 自分 in the last sentence? Press the word.", "最後の文の「自分」は、だれの経験から出た言葉ですか。言葉を押してください。"],
        hint: ["Bukan itu. Cari orang yang bercerita, bukan bendanya.", "Not that one. Look for the person telling the story, not a thing.", "ちがいます。物ではなく、話している人を探しましょう。"],
        why: ["Benar. Penulis memulai dari dirinya, 私, lalu menarik kesimpulan yang berlaku untuk banyak orang.", "Right. The writer starts with 私 and then draws a conclusion that fits many people.", "正解です。筆者は「私」の経験から始めて、多くの人に当てはまる考えを述べています。"],
      },
      events: [
        ["Peta di ponsel itu praktis", "Phone maps are convenient", "スマホの地図は便利だということ"],
        ["Penulis tidak lagi menghafal jalan", "The writer no longer remembers the way", "道を覚えなくなったこと"],
        ["Kemampuan kita mungkin berkurang", "Our own abilities may be shrinking", "自分でできることが減っているという考え"],
      ],
      titles: [["便利さで失うもの", "yang hilang karena kepraktisan", "what convenience takes away"], ["地図の正しい読み方", "cara membaca peta yang benar", "how to read a map"], ["新しいスマホの選び方", "cara memilih ponsel baru", "how to choose a new phone"]],
      gist: ["Benar. Setelah しかし, penulis membahas kemampuan yang hilang karena semuanya praktis.", "Right. After しかし, the writer talks about the skills we lose to convenience.", "正解です。「しかし」のあとで、便利さのために失うものを述べています。"],
      quiz: [
        { ask: "筆者が言いたいことはどれか。", options: ["スマホの地図は間違いが多い。", "道を覚える必要はもうない。", "便利さのために、できなくなることもある。", "地図は紙のほうが見やすい。"], answer: 2, why: ["Pendapat penulis ada di kalimat terakhir. Makin praktis, makin sedikit yang bisa dilakukan sendiri.", "The writer's opinion is in the last sentence: more convenience, less we can do alone.", "筆者の意見は最後の文にあります。"] },
        { ask: "筆者はどのように変わったか。", options: ["道を覚えなくなった。", "地図を買うようになった。", "スマホを使わなくなった。", "よく歩くようになった。"], answer: 0, why: ["〜なくなった menunjukkan perubahan: dulu hafal, sekarang tidak.", "〜なくなった shows a change: the writer used to remember, but no longer does.", "「道を覚えなくなった」とあります。"] },
      ],
    },
  ],
  // N2
  [
    {
      title: "会議室変更のお知らせ",
      name: ["Email kantor", "Office email", "会社のメール"],
      lines: [
        ["設備点検に伴い、明日の[会議室]を変更いたします。", "Karena ada pemeriksaan fasilitas, ruang rapat besok diganti.", "Because of an equipment inspection, tomorrow's meeting room has been changed."],
        ["会議は[三階]の第二会議室で行います。", "Rapat diadakan di Ruang Rapat 2 di lantai tiga.", "The meeting will be held in Meeting Room 2 on the third floor."],
        ["[*開始時刻]に{変更はありません}。", "Jam mulainya tidak berubah.", "The starting time has not changed."],
        ["[資料]は各自ご用意ください。", "Bahan rapat disiapkan masing-masing.", "Please bring your own materials."],
        ["欠席される方は、本日中に総務部までご連絡ください。", "Yang tidak hadir diminta menghubungi bagian umum hari ini juga.", "If you cannot attend, please contact General Affairs by the end of today."],
      ],
      words: [["点検", "てんけん", "pemeriksaan", "inspection"], ["変更", "へんこう", "perubahan", "change"], ["資料", "しりょう", "bahan, dokumen", "materials, documents"], ["欠席", "けっせき", "tidak hadir", "absence"]],
      point: {
        ask: ["変更はありません. Apa yang tidak berubah? Tekan katanya.", "変更はありません. What stays the same? Press the word.", "「変更はありません」とあります。変わらないものは何ですか。言葉を押してください。"],
        hint: ["Bukan itu. Lihat kata tepat di depan に変更はありません.", "Not that one. Look at the word right before に変更はありません.", "ちがいます。「に変更はありません」のすぐ前を見ましょう。"],
        why: ["Benar. Ruangannya berganti, tetapi jam mulainya, 開始時刻, tetap.", "Right. The room changes, but the starting time, 開始時刻, stays.", "正解です。会議室は変わりますが、「開始時刻」は同じです。"],
      },
      events: [
        ["Alasan ruang rapat diganti", "Why the room was changed", "会議室が変わる理由"],
        ["Tempat rapat yang baru", "Where the meeting will be", "新しい場所"],
        ["Keterangan tentang jam mulai", "Information about the starting time", "開始時刻について"],
        ["Yang harus dilakukan kalau tidak bisa hadir", "What to do if you cannot attend", "欠席する人への連絡"],
      ],
      titles: [["会議の場所が変わるお知らせ", "pemberitahuan ruang rapat diganti", "a notice that the meeting has moved"], ["会議が中止になるお知らせ", "pemberitahuan rapat dibatalkan", "a notice that the meeting is cancelled"], ["総務部の引っ越し", "bagian umum pindah kantor", "General Affairs is moving"]],
      gist: ["Benar. Rapatnya tetap ada, hanya ruangannya yang berganti.", "Right. The meeting still takes place, only the room is different.", "正解です。会議は行われますが、場所が変わります。"],
      quiz: [
        { ask: "明日の会議について、正しいものはどれか。", options: ["開始時刻が変わる。", "場所が変わる。", "中止になる。", "資料が配られる。"], answer: 1, why: ["会議室を変更いたします berarti ruang rapatnya diganti. Jam mulainya tetap.", "会議室を変更いたします means the room changes. The time does not.", "「会議室を変更いたします」とあります。時刻は変わりません。"] },
        { ask: "会議に出られない人は、どうしなければならないか。", options: ["本日中に総務部に連絡する。", "明日、第二会議室に行く。", "資料を用意して送る。", "設備の点検を手伝う。"], answer: 0, why: ["Kalimat terakhir menulis 本日中に総務部まで, hubungi bagian umum hari ini juga.", "The last sentence says 本日中に総務部まで, contact General Affairs today.", "最後の文に「本日中に総務部までご連絡ください」とあります。"] },
      ],
    },
    {
      title: "夏季休業のお知らせ",
      name: ["Toko libur", "Shop holiday", "店の休み"],
      lines: [
        ["誠に勝手ながら、[*八月十日から十五日まで]休業いたします。", "Mohon maaf, kami tutup dari tanggal 10 sampai 15 Agustus.", "We apologise, but we will be closed from August 10 to 15."],
        ["{期間中}にいただいた[ご注文]は、[十六日以降]、順次発送いたします。", "Pesanan yang masuk pada masa itu kami kirim bertahap mulai tanggal 16.", "Orders placed during that time will be shipped in turn from the 16th."],
        ["[お問い合わせ]へのご返信も、同じ扱いとなります。", "Balasan untuk pertanyaan juga mengikuti aturan yang sama.", "Replies to enquiries will be handled the same way."],
        ["ご不便をおかけいたしますが、ご了承ください。", "Mohon maaf atas ketidaknyamanannya dan mohon pengertiannya.", "We are sorry for the inconvenience and thank you for understanding."],
      ],
      words: [["休業", "きゅうぎょう", "tutup sementara", "being closed for business"], ["期間", "きかん", "masa, jangka waktu", "period"], ["注文", "ちゅうもん", "pesanan", "order"], ["発送", "はっそう", "pengiriman", "shipping"]],
      point: {
        ask: ["期間中 berarti selama masa itu. Masa yang mana? Tekan katanya.", "期間中 means during the period. Which period? Press it.", "「期間中」とは、いつのことですか。言葉を押してください。"],
        hint: ["Bukan itu. Cari tanggal mulai dan tanggal selesainya.", "Not that one. Look for a start date and an end date.", "ちがいます。始まる日と終わる日を探しましょう。"],
        why: ["Benar. 期間 menunjuk ke masa libur yang disebut di kalimat pertama.", "Right. 期間 points back to the closing dates in the first sentence.", "正解です。「期間」は、はじめの文の休みの間のことです。"],
      },
      events: [
        ["Tanggal toko tutup", "The dates the shop is closed", "店が休む日"],
        ["Kapan pesanan dikirim", "When orders are shipped", "注文を発送する時期"],
        ["Keterangan tentang balasan pertanyaan", "How enquiries are answered", "問い合わせへの返信について"],
        ["Permintaan maaf dan pengertian", "An apology and a request for understanding", "お詫びとお願い"],
      ],
      titles: [["休みの期間と発送の予定", "masa libur dan jadwal pengiriman", "closing dates and shipping plans"], ["新商品の発売日", "tanggal rilis produk baru", "the release date of a new product"], ["注文を取り消す方法", "cara membatalkan pesanan", "how to cancel an order"]],
      gist: ["Benar. Isinya masa libur dan apa yang terjadi pada pesanan selama libur.", "Right. It gives the closing dates and what happens to orders meanwhile.", "正解です。休む期間と、その間の注文について知らせています。"],
      quiz: [
        { ask: "十二日に注文した場合、どうなるか。", options: ["注文が取り消される。", "十二日のうちに発送される。", "店で受け取ることになる。", "十六日以降に発送される。"], answer: 3, why: ["Tanggal 12 masuk masa libur. Pesanan pada masa itu dikirim mulai tanggal 16.", "The 12th falls in the closing period. Those orders ship from the 16th.", "十二日は休みの期間中なので、十六日以降の発送になります。"] },
        { ask: "十一日に問い合わせのメールを送ると、返信はいつ来るか。", options: ["その日のうちに来る。", "十五日までに来る。", "十六日以降に来る。", "返信は来ない。"], answer: 2, why: ["同じ扱い berarti diperlakukan sama dengan pesanan, jadi balasannya mulai tanggal 16.", "同じ扱い means it is treated like the orders, so replies come from the 16th.", "「同じ扱い」とは、注文と同じく十六日以降になるということです。"] },
      ],
    },
  ],
  // N1
  [
    {
      title: "2025大阪・関西万博開会式開く",
      name: ["Berita", "News", "ニュース"],
      lines: [
        ["今回の大阪・関西万博には世界[158か国・地域]と7つの国際機関が参加し、「いのち輝く未来社会のデザイン」をテーマとして開催される。", "Diikuti 158 negara dan wilayah serta tujuh organisasi internasional. Temanya tentang merancang masyarakat masa depan.", "158 countries and regions and seven international organisations are taking part. The theme is about designing a future society."],
        ["一般公開は4月13日から10月13日までの半年間（[184日間]）にわたり行われ、国内での大規模な万博としては1970年大阪・2005年愛知での万博に次いで[20年ぶり]3度目となる。", "Dibuka untuk umum selama 184 hari, dari 13 April sampai 13 Oktober. Ini expo besar ketiga di Jepang, setelah jeda 20 tahun.", "It is open to the public for 184 days, from April 13 to October 13. It is Japan's third large expo and the first in 20 years."],
        ["万博協会は期間中の来場者は[*2820万人]程度を見込み、一般公開初日の13日は{そのうち}14万人以上が来場する見込みと予想している。", "Selama expo diperkirakan datang sekitar 28,2 juta orang. Lebih dari 140.000 di antaranya datang pada hari pertama, tanggal 13.", "About 28.2 million visitors are expected in total. More than 140,000 of them are expected on the first day, the 13th."],
      ],
      words: [["機関", "きかん", "lembaga, organisasi", "organisation"], ["開催", "かいさい", "penyelenggaraan", "holding an event"], ["来場者", "らいじょうしゃ", "pengunjung", "visitor"], ["初日", "しょにち", "hari pertama", "first day"]],
      point: {
        ask: ["そのうち berarti di antaranya. Dari jumlah yang mana 14万人 itu? Tekan angkanya.", "そのうち means out of those. Which total do the 14万人 belong to? Press the number.", "「そのうち」とは、どの数の中の14万人ですか。数を押してください。"],
        hint: ["Bukan itu. Angka yang dicari menghitung orang, bukan negara atau hari.", "Not that one. The number you need counts people, not countries or days.", "ちがいます。国や日数ではなく、人の数を探しましょう。"],
        why: ["Benar. 14万人 adalah bagian dari 2820万人, jumlah pengunjung selama expo.", "Right. The 14万人 are part of the 2820万人 expected over the whole expo.", "正解です。14万人は、期間中の来場者2820万人の一部です。"],
      },
      events: [
        ["Jumlah peserta dan temanya", "The participants and the theme", "参加国の数とテーマ"],
        ["Lama expo dibuka untuk umum", "How long it is open to the public", "一般公開の期間"],
        ["Perkiraan jumlah pengunjung", "The expected number of visitors", "来場者の見込み"],
      ],
      titles: [["万博の規模と来場者の見込み", "skala expo dan perkiraan pengunjungnya", "the size of the expo and its expected visitors"], ["大阪の歴史と文化", "sejarah dan budaya Osaka", "the history and culture of Osaka"], ["愛知万博の思い出", "kenangan expo Aichi", "memories of the Aichi expo"]],
      gist: ["Benar. Ketiga kalimatnya memberi ukuran expo: peserta, lama, dan jumlah pengunjung.", "Right. All three sentences give the scale: participants, length, and visitors.", "正解です。三つの文は、参加国、期間、来場者という規模を伝えています。"],
      quiz: [
        { ask: "一般公開は何日間行われるか。", options: ["13日間", "158日間", "184日間", "2005日間"], answer: 2, why: ["Di dalam kurung tertulis 184日間, sekitar setengah tahun.", "The brackets say 184日間, about half a year.", "「半年間（184日間）」とあります。"] },
        { ask: "一般公開初日の来場者は、どのくらいと予想されているか。", options: ["7万人以上", "14万人以上", "158万人以上", "2820万人以上"], answer: 1, why: ["初日 berarti hari pertama. Setelahnya tertulis 14万人以上.", "初日 means the first day. It is followed by 14万人以上.", "「初日の13日はそのうち14万人以上」とあります。"] },
      ],
      source: DOKKAI_NEWS.find((n) => n.title.startsWith("2025大阪"))!.source,
    },
    {
      title: "失敗から学ぶ",
      name: ["Esai singkat", "A short essay", "短い評論"],
      lines: [
        ["失敗から学べとよく言われる。", "Kita sering disuruh belajar dari kegagalan.", "People often tell us to learn from failure."],
        ["だが、[*失敗]そのものが[何か]を教えてくれるわけではない。", "Tetapi, kegagalan itu sendiri tidak mengajarkan apa-apa.", "But failure itself does not teach us anything."],
        ["なぜ{そうなった}のかを問い直す[手間]を惜しめば、失敗はただの[苦い思い出]に終わる。", "Kalau kita malas menanyakan kembali kenapa itu terjadi, kegagalan hanya akan menjadi kenangan pahit.", "If we do not take the trouble to ask why it happened, failure ends as nothing but a bitter memory."],
      ],
      words: [["失敗", "しっぱい", "kegagalan", "failure"], ["問い直す", "といなおす", "menanyakan kembali", "to ask again, to rethink"], ["手間", "てま", "tenaga dan waktu", "time and effort"], ["惜しむ", "おしむ", "enggan mengeluarkan", "to be unwilling to spend"]],
      point: {
        ask: ["なぜそうなったのか. Keadaan apa yang ditunjuk そう? Tekan katanya.", "なぜそうなったのか. What does そう refer to? Press the word.", "「なぜそうなったのか」の「そう」は、何を指しますか。言葉を押してください。"],
        hint: ["Bukan itu. Cari kejadian yang sebabnya perlu dipikirkan.", "Not that one. Look for the event whose cause needs thinking about.", "ちがいます。原因を考える必要がある出来事を探しましょう。"],
        why: ["Benar. そうなった berarti mengalami 失敗, kegagalan yang dibahas sejak awal.", "Right. そうなった means ending up in 失敗, the failure discussed from the start.", "正解です。「そうなった」とは、「失敗」したことを指します。"],
      },
      events: [
        ["Nasihat yang sering kita dengar", "Advice we often hear", "よく言われること"],
        ["Bantahan penulis", "The writer disagrees", "筆者の反論"],
        ["Akibat kalau sebabnya tidak dipikirkan", "What happens if we do not think about the cause", "原因を考えない場合の結果"],
      ],
      titles: [["失敗を学びに変えるもの", "yang mengubah kegagalan menjadi pelajaran", "what turns failure into learning"], ["失敗を避ける方法", "cara menghindari kegagalan", "how to avoid failure"], ["思い出の大切さ", "pentingnya kenangan", "the value of memories"]],
      gist: ["Benar. Menurut penulis, kegagalan baru berguna kalau sebabnya dipikirkan.", "Right. The writer says failure only helps if we think about its cause.", "正解です。原因を考えてはじめて学びになる、というのが筆者の考えです。"],
      quiz: [
        { ask: "筆者の考えに合うものはどれか。", options: ["失敗は原因を考えてこそ学びになる。", "失敗は早く忘れたほうがよい。", "失敗しない方法を選ぶべきだ。", "苦い思い出ほど役に立つ。"], answer: 0, why: ["Setelah だが, penulis menyampaikan pendapatnya. Kegagalan baru berguna kalau sebabnya dipikirkan.", "The writer's own view comes after だが: failure helps only when you think about its cause.", "「だが」のあとに筆者の考えがあります。原因を問い直すことが大切だと述べています。"] },
        { ask: "「手間」とは、ここでは何をする手間か。", options: ["失敗の原因を考える手間", "失敗を人に話す手間", "思い出を書き残す手間", "新しい仕事を探す手間"], answer: 0, why: ["Tepat di depan 手間 tertulis なぜそうなったのかを問い直す, menanyakan kembali sebabnya.", "Right before 手間 it says なぜそうなったのかを問い直す, asking again why it happened.", "「なぜそうなったのかを問い直す手間」とあります。"] },
      ],
    },
  ],
];

export const LESSONS: ReadingLesson[] = L.flatMap((list, i) => list.map((x, j) => ({ ...x, id: `n${5 - i}-${j + 1}`, level: 5 - i, number: j + 1 })));
export const lessonsOf = (level: number) => LESSONS.filter((l) => l.level === level);
export const lessonById = (id: string | null) => LESSONS.find((l) => l.id === id) ?? null;

export type Segment = { text: string; kind: "text" | "asked" | "pick"; right?: boolean };
/** Baris bertanda menjadi potongan teks, kata yang ditanyakan, dan kata yang bisa ditekan. */
export const segments = (marked: string): Segment[] =>
  marked
    .split(/(\[[^\]]+\]|\{[^}]+\})/)
    .filter(Boolean)
    .map((s) => (s[0] === "[" ? { text: s.slice(1, -1).replace("*", ""), kind: "pick", right: s[1] === "*" } : s[0] === "{" ? { text: s.slice(1, -1), kind: "asked" } : { text: s, kind: "text" }));
export const plain = (marked: string) => marked.replace(/[[\]{}*]/g, "");
export const textOf = (l: ReadingLesson) => l.lines.map((x) => plain(x[0]));
/** Jumlah huruf tanpa tanda baca dan spasi. */
export const letters = (text: string) => text.replace(/[\s、。「」『』（）・？！]/g, "").length;

/** Urutan tampil yang tetap, supaya jawaban tidak selalu di tempat yang sama dan tidak berubah saat halaman dimuat ulang. */
export const mixed = (n: number, seed: string) => {
  const order = { 3: [[1, 2, 0], [2, 0, 1], [1, 0, 2]], 4: [[2, 0, 3, 1], [3, 1, 0, 2], [1, 3, 2, 0]] }[n] ?? [Array.from({ length: n }, (_, i) => i)];
  return order[[...seed].reduce((s, c) => s + c.charCodeAt(0), 0) % order.length];
};
