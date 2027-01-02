# Kelas bicara 話す untuk lima percakapan selain "Di toko" (user 2027-01-02 13:58 WIB). Naskahnya ditulis MANABI dengan
# bantuan AI dan belum diperiksa guru. Jalankan dari folder backend (butuh SudachiPy untuk furigana):
#   python ../docs/design/conversation-speak/kelas.py            -> frontend/src/components/choukai/speak-lessons.json
#   python ../docs/design/conversation-speak/kelas.py suara      -> juga rekaman public/choukai/speak/<kelas>/ (VOICEVOX 0.24.1)
# Susunan percakapannya sama untuk semua kelas (SHAPE di speak-data.ts), jadi di sini hanya kalimatnya.
import io, json, os, re, subprocess, sys, urllib.parse, urllib.request, wave

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
OUT = ROOT + "/frontend/src/components/choukai/speak-lessons.json"
SOUND = ROOT + "/frontend/public/choukai/speak"
SAID = "s1 s2 s3 s4 m1 a1 m2 a2 a3 a4 a5 a6 a7 a8 a9 a10 a11 a12 s5 s6 s7 s8 s9 s10 s11".split()
TURNS = ["t%d" % i for i in range(1, 12)]

# Tiap kelas: level, kecepatan suara, judul, ucapan (urut SAID), jawaban siswa (urut TURNS, dua arah), lalu teks id dan en:
# judul, bagian telepon (judul, keterangan), kartu tugas (4), tombol ulang, arti ucapan (urut SAID), niat jawaban (urut TURNS).
L = {}
L["clinic"] = dict(level=4, speed=0.98, big="予約を変える", said=[
 "皆さん、こんにちは。最近、体の調子はどうですか。", "私も元気ですよ。ありがとうございます。", "それは大変ですね。早く歯医者に行ったほうがいいですよ。",
 "今日は予約の話をします。ミンさん、アンディさんに聞いてください。",
 "アンディさん、最近、歯医者に行きましたか。", "はい、先月行きました。ミンさんは？", "私は歯医者が怖くて、なかなか行けないんです。",
 "そうなんですか。リナさんは、歯医者の予約をしたことがありますか。",
 "私はいつも電話で予約します。今日は、電話の練習をしてみませんか。", "ええ、電話でできますよ。今日は、電話の練習をしてみませんか。",
 "よかった。じゃ、私が受付の人になりますね。", "予約を変える練習です。私が受付の人になりますね。",
 "はい、まなび歯科です。ご予約の変更ですね。いつがよろしいですか。", "申し訳ありません。あさっての三時はいっぱいなんです。",
 "あさっては四時半が空いています。ただ、少し遅い時間になりますが。", "四時半ですね。では、あさっての四時半にお待ちしています。",
 "四時半なら空いています。あさっての四時半でよろしいですか。", "金曜日の午前ですね。では、金曜日の十時にお待ちしています。",
 "リナさん、歯が痛くなったら、どうしますか。", "そうですね。歯医者は怖くないですか。", "なるほど。でも、治らなかったらどうしますか。",
 "私も子どものころは怖かったです。リナさん、よく話せましたね。", "すごいですね。私は少し苦手です。",
 "私はすぐ歯医者に行きます。リナさん、よく話せましたね。", "いいですね。今日の練習が役に立ちますね。"],
 turns=[
 ["はい、元気です。先生はどうですか。", "実は、少し歯が痛いんです。"],
 ["はい、あります。アンディさんは、どうやって予約しますか。", "いいえ、まだありません。電話で予約するんですか。"],
 ["いいですね。ぜひ練習したいです。", "電話の練習、ですか。どんな練習ですか。"],
 ["もしもし、予約を変えたいんですが、今、よろしいですか。", "もしもし、リナと申します。予約のことでお電話しました。"],
 ["あさっての三時にお願いできますか。", "あさってがいいんですが、何時が空いていますか。"],
 ["じゃ、四時半はどうですか。", "いっぱい、ですか。何時なら空いていますか。"],
 ["じゃ、金曜日の午前はどうですか。", "大丈夫です。四時半でお願いします。"],
 ["はい、よろしくお願いします。失礼します。", "分かりました。ありがとうございました。失礼します。"],
 ["すぐ歯医者に行きます。痛いのは嫌ですから。", "薬を飲んで、少し様子を見ます。"],
 ["少し怖いです。先生は怖くないですか。", "いいえ、怖くないです。"],
 ["そのときは歯医者に行きます。先生はどうしますか。", "歯医者に予約の電話をします。"]],
 id=dict(title="Hari ini kamu mengubah janji di klinik gigi lewat telepon.", call=["Menelepon klinik gigi", "アンディさん berperan sebagai petugas penerima. Jawabannya bisa di luar dugaan."],
  card=["Kamu menelepon klinik gigi", "Pindahkan janjimu ke hari lain. Pastikan:", "Hari apa", "Jam berapa"], redo="Ulangi teleponnya",
  mean=["Halo semuanya. Akhir-akhir ini bagaimana kondisi badan kalian?", "Saya juga sehat. Terima kasih.", "Wah, repot ya. Sebaiknya cepat ke dokter gigi.",
   "Hari ini kita bicara soal membuat janji. Min, tolong tanya Andi.",
   "Andi, akhir-akhir ini pergi ke dokter gigi?", "Ya, bulan lalu. Kalau Min?", "Saya takut dokter gigi, jadi susah sekali mau pergi.",
   "Begitu ya. Rina pernah membuat janji di dokter gigi?",
   "Saya selalu membuat janji lewat telepon. Hari ini mau coba latihan menelepon?", "Ya, bisa lewat telepon. Hari ini mau coba latihan menelepon?",
   "Syukurlah. Kalau begitu saya jadi petugas penerimanya, ya.", "Latihan mengubah janji. Saya jadi petugas penerimanya, ya.",
   "Ya, Klinik Gigi Manabi. Mau mengubah janji, ya. Kapan enaknya?", "Mohon maaf. Lusa jam tiga sudah penuh.",
   "Lusa yang kosong jam setengah lima. Hanya saja jamnya agak sore.", "Jam setengah lima, ya. Kami tunggu lusa jam setengah lima.",
   "Jam setengah lima kosong. Lusa jam setengah lima, bisa?", "Jumat pagi, ya. Kami tunggu hari Jumat jam sepuluh.",
   "Rina, kalau gigi sakit, apa yang kamu lakukan?", "Betul. Tidak takut dokter gigi?", "Begitu. Tapi kalau tidak sembuh, bagaimana?",
   "Waktu kecil saya juga takut. Rina, bicaramu bagus.", "Hebat. Saya agak tidak suka.",
   "Saya langsung ke dokter gigi. Rina, bicaramu bagus.", "Bagus. Latihan hari ini jadi berguna, ya."],
  intent=[["Jawab, lalu tanya balik", "Cerita gigimu agak sakit"], ["Jawab pernah, lalu tanya caranya", "Jawab belum, lalu pastikan caranya"],
   ["Tunjukkan kamu mau berlatih", "Ulangi katanya, lalu tanya latihannya"], ["Buka telepon dan sebut keperluanmu", "Sebut namamu dulu"],
   ["Minta lusa jam tiga", "Minta lusa, lalu tanya jam yang kosong"], ["Tawarkan jam lain", "Ulangi yang kamu dengar, lalu tanya jam kosong"],
   ["Tawarkan hari lain", "Terima jam setengah lima"], ["Tutup telepon dengan sopan", "Ucapkan terima kasih, lalu tutup"],
   ["Bilang langsung ke dokter gigi, dengan alasannya", "Bilang minum obat dulu"], ["Jawab, lalu tanya Sensei", "Jawab singkat"], ["Jawab, lalu tanya Sensei", "Jawab singkat"]]),
 en=dict(title="Today you change a dental appointment by phone.", call=["Calling the dental clinic", "アンディさん plays the receptionist. The answers may surprise you."],
  card=["You call the dental clinic", "Move your appointment to another day. Settle:", "Which day", "What time"], redo="Repeat the call",
  mean=["Hello everyone. How have you been feeling lately?", "I am well too. Thank you.", "That sounds hard. You should see a dentist soon.",
   "Today we talk about appointments. Min, please ask Andi.",
   "Andi, have you been to the dentist lately?", "Yes, last month. How about you, Min?", "I am scared of dentists, so I can hardly go.",
   "I see. Rina, have you ever booked a dentist?",
   "I always book by phone. Shall we practise a phone call today?", "Yes, you can do it by phone. Shall we practise a phone call today?",
   "Good. Then I will be the receptionist.", "Changing an appointment. I will be the receptionist.",
   "Manabi Dental. You would like to change your appointment. When would suit you?", "I am sorry. Three o'clock the day after tomorrow is full.",
   "Half past four is free the day after tomorrow. It is a little late, though.", "Half past four. We will see you the day after tomorrow at half past four.",
   "Half past four is free. Is half past four the day after tomorrow all right?", "Friday morning. We will see you on Friday at ten.",
   "Rina, what do you do when a tooth starts to hurt?", "Right. Are you not scared of the dentist?", "I see. But what if it does not get better?",
   "I was scared as a child too. Rina, you spoke well.", "Impressive. I am not so good with it.",
   "I go to the dentist straight away. Rina, you spoke well.", "Good. Today's practice will be useful."],
  intent=[["Answer, then ask back", "Say your tooth hurts a little"], ["Say yes, then ask how", "Say not yet, then check how"],
   ["Show you want to practise", "Repeat the word, then ask about it"], ["Open the call and say why", "Give your name first"],
   ["Ask for three the day after tomorrow", "Ask for that day, then which time is free"], ["Offer another time", "Repeat what you heard, then ask what is free"],
   ["Offer another day", "Accept half past four"], ["Close the call politely", "Say thanks, then close"],
   ["Say you go at once, with a reason", "Say you take medicine first"], ["Answer, then ask Sensei", "Give a short answer"], ["Answer, then ask Sensei", "Give a short answer"]]),
 ja=dict(title="今日は電話で歯医者の予約を変えます。", call=["歯医者に電話します", "アンディさんが受付の人です。"], card=["歯医者に電話します", "予約をほかの日に変えましょう。決めること：", "何曜日", "何時"], redo="電話をもう一度"))

L["phone"] = dict(level=4, speed=0.98, big="友だちを誘う", said=[
 "皆さん、こんにちは。週末は何をしましたか。", "私は友だちと食事をしました。楽しかったですよ。", "いいですね。休むことも大切です。",
 "今日は友だちを誘う練習です。友だちの言葉で話しましょう。ミンさん、どうぞ。",
 "アンディ、今度の土曜日、ひま？", "うん、ひまだよ。ミンは？", "私は土曜日、アルバイトがあるんだ。", "そっか、残念。リナは？土曜日、ひま？",
 "映画を見に行かない？新しい映画が始まったんだ。", "日曜日でもいいよ。映画を見に行かない？",
 "よかった。じゃ、あとで電話してね。", "アニメの映画だよ。じゃ、あとで電話してね。",
 "うん、大丈夫だよ。映画、何時に会う？", "あ、ごめん。十二時はまだアルバイトなんだ。", "一時がいいな。でも、その前にお昼を食べたいんだけど。",
 "うん、分かった。じゃ、一時に駅の前でね。", "十二時半に終わるよ。一時に駅の前でどう？", "いいね。じゃ、一時に駅の前のカフェでね。",
 "リナさん、どんな映画が好きですか。", "いいですね。よく映画館で見ますか。", "そうですか。じゃ、休みの日は何をしますか。",
 "私はあまり行きません。家で見るのが好きです。リナさん、よく話せましたね。", "家でゆっくり見るのもいいですね。",
 "私は本を読みます。リナさん、よく話せましたね。", "いいですね。どんな音楽か、今度教えてください。"],
 turns=[
 ["映画を見ました。先生は何をしましたか。", "家でゆっくりしました。"],
 ["うん、ひまだよ。何かするの？", "土曜日はちょっと。日曜日ならひまだよ。"],
 ["いいね。私も見たかったんだ。", "映画？どんな映画？"],
 ["もしもし、アンディ？今、大丈夫？", "もしもし、リナだけど。今、話せる？"],
 ["十二時に駅で会わない？", "駅で会おうよ。何時がいい？"],
 ["じゃ、一時はどう？", "アルバイト？何時に終わるの？"],
 ["じゃ、駅の前のカフェで食べない？", "ごめん、お昼は食べてから行くよ。"],
 ["うん、分かった。じゃ、またね。", "一時だね。分かった。じゃ、またね。"],
 ["アニメが好きです。絵がきれいですから。", "映画はあまり見ません。"],
 ["はい、月に一回ぐらい行きます。先生はよく行きますか。", "いいえ、家で見ることが多いです。"],
 ["よく散歩をします。先生は何をしますか。", "音楽を聞いています。"]],
 id=dict(title="Hari ini kamu mengajak teman menonton film dengan bahasa santai.", call=["Menelepon アンディさん", "Dengan teman, pakai bentuk santai. Jawabannya bisa di luar dugaan."],
  card=["Kamu menelepon アンディさん", "Buat janji menonton film. Cari tahu:", "Jam berapa", "Bertemu di mana"], redo="Ulangi teleponnya",
  mean=["Halo semuanya. Akhir pekan kemarin melakukan apa?", "Saya makan bersama teman. Menyenangkan.", "Bagus. Istirahat juga penting.",
   "Hari ini latihan mengajak teman. Pakai bahasa antarteman. Min, silakan.",
   "Andi, Sabtu ini senggang?", "Ya, senggang. Kalau Min?", "Sabtu aku ada kerja paruh waktu.", "Oh, sayang sekali. Kalau Rina? Sabtu senggang?",
   "Mau nonton film? Ada film baru yang mulai tayang.", "Minggu juga boleh. Mau nonton film?",
   "Syukurlah. Nanti telepon aku, ya.", "Film anime. Nanti telepon aku, ya.",
   "Ya, bisa. Filmnya, kita ketemu jam berapa?", "Ah, maaf. Jam dua belas aku masih kerja.", "Enaknya jam satu. Tapi sebelumnya aku mau makan siang dulu.",
   "Oke. Kalau begitu jam satu di depan stasiun.", "Selesai jam setengah satu. Jam satu di depan stasiun, bagaimana?", "Boleh. Kalau begitu jam satu di kafe depan stasiun.",
   "Rina, suka film seperti apa?", "Bagus. Sering menonton di bioskop?", "Begitu ya. Lalu hari libur biasanya melakukan apa?",
   "Saya jarang pergi. Saya suka menonton di rumah. Rina, bicaramu bagus.", "Menonton santai di rumah juga enak.",
   "Saya membaca buku. Rina, bicaramu bagus.", "Bagus. Lain kali ceritakan musiknya seperti apa."],
  intent=[["Jawab, lalu tanya balik", "Bilang kamu santai di rumah"], ["Jawab senggang, lalu tanya rencananya", "Tolak halus, lalu tawarkan hari Minggu"],
   ["Tunjukkan kamu juga mau menonton", "Ulangi katanya, lalu tanya filmnya"], ["Sapa, lalu tanya apakah dia bisa bicara", "Sebut namamu dulu"],
   ["Usulkan jam dua belas di stasiun", "Tanya dulu dia lebih suka jam berapa"], ["Tawarkan jam lain", "Ulangi yang kamu dengar, lalu tanya selesainya"],
   ["Ajak makan di kafe depan stasiun", "Bilang kamu makan dulu sebelum berangkat"], ["Tutup percakapan", "Pastikan jamnya, lalu tutup"],
   ["Cerita film kesukaanmu dengan alasannya", "Bilang jarang menonton film"], ["Jawab, lalu tanya Sensei", "Jawab singkat"], ["Jawab, lalu tanya Sensei", "Jawab singkat"]]),
 en=dict(title="Today you invite a friend to a film in casual speech.", call=["Calling アンディさん", "With friends, use the casual form. The answers may surprise you."],
  card=["You call アンディさん", "Make plans to see a film. Find out:", "What time", "Where to meet"], redo="Repeat the call",
  mean=["Hello everyone. What did you do at the weekend?", "I had a meal with a friend. It was fun.", "Good. Resting matters too.",
   "Today we practise inviting a friend. Speak the way friends do. Min, go ahead.",
   "Andi, are you free this Saturday?", "Yes, I am. How about you, Min?", "I have my part-time job on Saturday.", "Oh, that is a pity. Rina? Are you free on Saturday?",
   "Shall we go and see a film? A new one has just started.", "Sunday is fine too. Shall we go and see a film?",
   "Great. Call me later.", "It is an animated film. Call me later.",
   "Yes, I can talk. What time shall we meet for the film?", "Oh, sorry. At twelve I am still at work.", "One o'clock would be good. But I want lunch before that.",
   "All right. One o'clock in front of the station.", "I finish at half past twelve. How about one in front of the station?", "Nice. One o'clock at the café in front of the station.",
   "Rina, what kind of films do you like?", "Nice. Do you often watch at the cinema?", "I see. Then what do you do on days off?",
   "I do not go much. I like watching at home. Rina, you spoke well.", "Watching at home is nice too.",
   "I read books. Rina, you spoke well.", "Nice. Tell me about the music next time."],
  intent=[["Answer, then ask back", "Say you relaxed at home"], ["Say you are free, then ask the plan", "Decline gently, then offer Sunday"],
   ["Show you wanted to see it too", "Repeat the word, then ask which film"], ["Greet, then ask if he can talk", "Give your name first"],
   ["Suggest twelve at the station", "Ask which time he prefers"], ["Offer another time", "Repeat what you heard, then ask when it ends"],
   ["Suggest lunch at the station café", "Say you will eat before you come"], ["Close the talk", "Confirm the time, then close"],
   ["Say what you like, with a reason", "Say you rarely watch films"], ["Answer, then ask Sensei", "Give a short answer"], ["Answer, then ask Sensei", "Give a short answer"]]),
 ja=dict(title="今日は友だちを映画に誘います。", call=["アンディさんに電話します", "友だちには、ふつうの形で話しましょう。"], card=["アンディさんに電話します", "映画の約束をしましょう。決めること：", "何時", "どこで会うか"], redo="電話をもう一度"))

L["home"] = dict(level=3, speed=1.02, big="頼みごとをする", said=[
 "皆さん、こんにちは。今日は朝ご飯を食べてきましたか。", "私はパンと卵を食べました。しっかり食べると元気が出ますね。", "そうですか。お昼はしっかり食べてくださいね。",
 "今日は頼みごとの練習です。ミンさん、アンディさんに何か頼んでみてください。",
 "アンディさん、悪いんだけど、帰りに牛乳を買ってきてくれない？", "いいよ。ほかに何か要るものある？", "ううん、牛乳だけで大丈夫。ありがとう、助かる。",
 "どういたしまして。リナさんは、だれかに買い物を頼むことある？",
 "できるだけ買ってくるよ。そうだ、今日の晩ご飯、一緒に作らない？", "えらいね。そうだ、今日の晩ご飯、一緒に作らない？",
 "よかった。足りないものがあったら、あとで電話して。", "カレーにしようと思ってる。足りないものがあったら、あとで電話して。",
 "うん、今、スーパーにいるよ。何か買ってきてほしいものある？", "あ、ごめん。卵はもう売り切れてたんだ。", "卵はあるよ。でも、十個入りしか残ってないけど。",
 "分かった。じゃ、それを買って帰るね。", "駅前の店にはあると思う。帰りに寄ってみるよ。", "あ、奥に六個入りがあった。じゃ、これを買って帰るね。",
 "リナさん、頼みごとをするとき、どんなことに気をつけていますか。", "いいですね。では、頼みを断られたら、どうしますか。", "そうですか。では、最近だれかに何か頼みましたか。",
 "私は少し待ってから、もう一度お願いします。リナさん、よく話せましたね。", "それも一つの方法ですね。無理はしないでくださいね。",
 "私は同僚に仕事を少しお願いしました。リナさん、よく話せましたね。", "そうですか。困ったときは、遠慮しないで頼んでくださいね。"],
 turns=[
 ["はい、食べてきました。先生は何を食べましたか。", "いいえ、時間がなくて食べられませんでした。"],
 ["うん、よくあるよ。アンディさんは頼まれたら、どうする？", "あまりないかな。自分で行くほうが多いよ。"],
 ["いいね。何を作るか楽しみ。", "晩ご飯？何を作るつもり？"],
 ["もしもし、アンディさん？今、ちょっといい？", "もしもし、リナだけど。まだ外にいる？"],
 ["卵を買ってきてくれない？", "お願いがあるんだけど、卵はまだ売ってる？"],
 ["じゃ、代わりに豆腐を買ってきてくれる？", "売り切れ？ほかの店にもないかな。"],
 ["十個は多いなあ。ほかのサイズはない？", "十個入りでいいよ。お願い。"],
 ["うん、お願い。じゃ、あとでね。", "分かった。ありがとう、助かる。じゃ、あとでね。"],
 ["相手が忙しくないか、確かめるようにしています。", "特に考えたことはありません。"],
 ["ほかの人に頼みます。先生ならどうしますか。", "自分でやることにします。"],
 ["はい、友だちに引っ越しの手伝いを頼みました。先生はどうですか。", "いいえ、最近は頼んでいません。"]],
 id=dict(title="Hari ini kamu meminta tolong teman serumah lewat telepon.", call=["Menelepon アンディさん", "Dia sedang di supermarket. Jawabannya bisa di luar dugaan."],
  card=["Kamu menelepon アンディさん", "Dia sedang di supermarket. Minta tolong belikan bahan. Pastikan:", "Barang yang dibeli", "Dia menyanggupinya"], redo="Ulangi teleponnya",
  mean=["Halo semuanya. Hari ini sudah sarapan sebelum datang?", "Saya makan roti dan telur. Kalau makan cukup, badan jadi bertenaga.", "Begitu ya. Makan siangnya yang cukup, ya.",
   "Hari ini latihan meminta tolong. Min, coba minta tolong sesuatu ke Andi.",
   "Andi, maaf merepotkan, pulang nanti bisa belikan susu?", "Boleh. Ada lagi yang perlu?", "Tidak, susu saja cukup. Terima kasih, aku terbantu.",
   "Sama-sama. Rina pernah minta orang lain membelikan sesuatu?",
   "Sebisa mungkin aku belikan. Oh ya, makan malam hari ini mau masak bersama?", "Hebat. Oh ya, makan malam hari ini mau masak bersama?",
   "Syukurlah. Kalau ada yang kurang, nanti telepon aku.", "Rencananya kari. Kalau ada yang kurang, nanti telepon aku.",
   "Ya, aku sedang di supermarket. Ada yang mau dibelikan?", "Ah, maaf. Telurnya sudah habis.", "Telur ada. Tapi yang tersisa cuma isi sepuluh.",
   "Oke. Kalau begitu aku beli itu lalu pulang.", "Kurasa di toko depan stasiun ada. Pulang nanti aku mampir.", "Ah, di belakang ada yang isi enam. Aku beli ini lalu pulang.",
   "Rina, waktu meminta tolong, apa yang kamu perhatikan?", "Bagus. Lalu kalau permintaanmu ditolak, bagaimana?", "Begitu ya. Lalu akhir-akhir ini pernah minta tolong ke seseorang?",
   "Saya menunggu sebentar, lalu meminta sekali lagi. Rina, bicaramu bagus.", "Itu juga salah satu cara. Jangan memaksakan diri, ya.",
   "Saya meminta rekan kerja mengerjakan sedikit pekerjaan. Rina, bicaramu bagus.", "Begitu ya. Kalau sedang kesulitan, jangan sungkan minta tolong."],
  intent=[["Jawab, lalu tanya balik", "Bilang tidak sempat sarapan"], ["Jawab sering, lalu tanya dia", "Bilang lebih sering pergi sendiri"],
   ["Tunjukkan kamu menantikannya", "Ulangi katanya, lalu tanya mau masak apa"], ["Sapa, lalu tanya apakah dia ada waktu", "Sebut namamu, lalu tanya dia di mana"],
   ["Langsung minta belikan telur", "Buka dengan sopan, lalu tanya telurnya masih ada"], ["Minta barang pengganti", "Ulangi yang kamu dengar, lalu tanya toko lain"],
   ["Bilang terlalu banyak, lalu tanya ukuran lain", "Terima yang isi sepuluh"], ["Tutup percakapan", "Ucapkan terima kasih, lalu tutup"],
   ["Cerita hal yang kamu perhatikan", "Bilang belum pernah memikirkannya"], ["Jawab, lalu tanya Sensei", "Jawab singkat"], ["Jawab, lalu tanya Sensei", "Jawab singkat"]]),
 en=dict(title="Today you ask a housemate for a favour by phone.", call=["Calling アンディさん", "He is at the supermarket. The answers may surprise you."],
  card=["You call アンディさん", "He is at the supermarket. Ask him to buy something. Settle:", "What he buys", "He agrees to do it"], redo="Repeat the call",
  mean=["Hello everyone. Did you have breakfast before coming today?", "I had bread and eggs. A proper meal gives you energy.", "I see. Have a proper lunch, then.",
   "Today we practise asking for favours. Min, try asking Andi for something.",
   "Andi, sorry to ask, but could you buy milk on your way home?", "Sure. Anything else you need?", "No, just milk. Thanks, that helps.",
   "You are welcome. Rina, do you ever ask someone to shop for you?",
   "I buy it if I can. By the way, shall we cook dinner together tonight?", "Good for you. By the way, shall we cook dinner together tonight?",
   "Great. If something is missing, call me later.", "I am thinking of curry. If something is missing, call me later.",
   "Yes, I am at the supermarket now. Anything you want me to buy?", "Oh, sorry. The eggs were already sold out.", "They have eggs. But only packs of ten are left.",
   "Got it. I will buy that and come home.", "I think the shop by the station has some. I will stop by on the way home.", "Oh, there was a pack of six at the back. I will buy this and come home.",
   "Rina, what do you keep in mind when you ask a favour?", "Good. And what do you do if you are turned down?", "I see. Have you asked anyone for something lately?",
   "I wait a little and ask once more. Rina, you spoke well.", "That is one way too. Do not push yourself.",
   "I asked a colleague to take a little work. Rina, you spoke well.", "I see. When you are stuck, do not hesitate to ask."],
  intent=[["Answer, then ask back", "Say you had no time to eat"], ["Say often, then ask him", "Say you mostly go yourself"],
   ["Show you look forward to it", "Repeat the word, then ask what to cook"], ["Greet, then ask if he has a moment", "Give your name, then ask where he is"],
   ["Ask him to buy eggs", "Open politely, then ask if eggs are left"], ["Ask for something else instead", "Repeat what you heard, then ask about other shops"],
   ["Say ten is too many, then ask for another size", "Accept the pack of ten"], ["Close the talk", "Say thanks, then close"],
   ["Say what you keep in mind", "Say you never thought about it"], ["Answer, then ask Sensei", "Give a short answer"], ["Answer, then ask Sensei", "Give a short answer"]]),
 ja=dict(title="今日は電話で頼みごとをします。", call=["アンディさんに電話します", "アンディさんは今スーパーにいます。"], card=["アンディさんに電話します", "買い物を頼みましょう。決めること：", "買う物", "引き受けてもらう"], redo="電話をもう一度"))

L["office"] = dict(level=2, speed=1.08, big="日程を調整する", said=[
 "皆さん、こんにちは。最近、お仕事や勉強は忙しいですか。", "私も今週は会議が多くて、ばたばたしています。", "それはよかったですね。余裕があるうちに、準備を進めましょう。",
 "今日は仕事の日程を調整する練習です。ミンさん、アンディさんに来週の予定を聞いてください。",
 "アンディさん、来週の会議の件ですが、ご都合はいかがでしょうか。", "火曜日でしたら空いております。ミンさんはいかがですか。", "申し訳ありません。火曜日は出張が入っておりまして。",
 "そうですか。リナさんは、来週のご予定はいかがですか。",
 "資料は私のほうで用意いたします。詳しい時間は、お電話で決めませんか。", "水曜日ですね。確認いたします。詳しい時間は、お電話で決めませんか。",
 "では、のちほどお電話をお待ちしております。", "午後でしたら、いつでも結構です。お電話をお待ちしております。",
 "はい、大丈夫です。会議は何時からにいたしましょうか。", "申し訳ございません。午前中は別の打ち合わせが入っておりまして。",
 "午後二時からですと助かります。ただ、会議室が空いているかどうか、まだ分からないのですが。", "ありがとうございます。では、午後二時からということで、よろしくお願いいたします。",
 "正午には終わる予定です。午後二時からでしたら、確実に出席できます。", "それは助かります。では、午後二時からオンラインでお願いいたします。",
 "リナさん、仕事の電話で、難しいと感じるのはどんなところですか。", "なるほど。敬語に慣れるために、何かしていることはありますか。", "確かに電話は聞き取りにくいですね。聞き取れなかったときは、どうしていますか。",
 "私は、よく使う表現をメモしておくことをおすすめします。リナさん、よく話せましたね。", "そうですか。まずは、今日の表現を一つ使ってみてください。",
 "私も同じようにお願いしています。リナさん、よく話せましたね。", "それはいい方法ですね。相手も安心すると思います。"],
 turns=[
 ["はい、少し忙しいです。先生はいかがですか。", "いいえ、今週は落ち着いています。"],
 ["火曜日でしたら出席できます。資料はどなたが用意なさいますか。", "あいにく火曜日は難しいのですが、水曜日はいかがでしょうか。"],
 ["承知しました。そうしていただけると助かります。", "お電話、ですか。いつごろおかけすればよろしいでしょうか。"],
 ["お忙しいところ恐れ入ります。会議の件で、今お時間よろしいでしょうか。", "お世話になっております。リナと申します。会議の件でお電話いたしました。"],
 ["午前十時からでお願いできますでしょうか。", "こちらは何時でも構いませんが、ご希望はございますか。"],
 ["では、午後二時からはいかがでしょうか。", "打ち合わせ、ですか。何時ごろ終わるご予定でしょうか。"],
 ["でしたら、オンラインで行うのはいかがでしょうか。", "会議室はこちらで確認しておきます。"],
 ["承知いたしました。では、失礼いたします。", "午後二時からですね。承知いたしました。失礼いたします。"],
 ["敬語を使い分けるところです。とっさに言葉が出てこないんです。", "相手の声が聞き取りにくいところです。"],
 ["ドラマの会話をまねしています。先生のおすすめの方法はありますか。", "特に何もしていません。"],
 ["もう一度おっしゃっていただけますか、とお願いしています。先生はどうなさいますか。", "聞こえたところを繰り返して、確かめます。"]],
 id=dict(title="Hari ini kamu mengatur jadwal rapat dengan bahasa hormat.", call=["Menelepon アンディさん", "アンディさん berperan sebagai rekan dari perusahaan mitra. Jawabannya bisa di luar dugaan."],
  card=["Kamu menelepon perusahaan mitra", "Tentukan jam rapat minggu depan. Pastikan:", "Mulai jam berapa", "Dia bisa hadir"], redo="Ulangi teleponnya",
  mean=["Halo semuanya. Akhir-akhir ini pekerjaan atau belajarnya sibuk?", "Minggu ini saya juga banyak rapat, jadi serba terburu-buru.", "Syukurlah. Selagi longgar, mari siapkan segala sesuatunya.",
   "Hari ini latihan mengatur jadwal kerja. Min, tolong tanyakan jadwal minggu depan ke Andi.",
   "Pak Andi, soal rapat minggu depan, kapan Bapak bisa?", "Kalau hari Selasa saya kosong. Bagaimana dengan Min?", "Mohon maaf. Hari Selasa saya ada dinas luar.",
   "Begitu ya. Kalau Rina, bagaimana jadwal minggu depan?",
   "Bahannya saya yang siapkan. Jam pastinya kita tentukan lewat telepon, bagaimana?", "Hari Rabu, ya. Saya periksa dulu. Jam pastinya kita tentukan lewat telepon, bagaimana?",
   "Baik, saya tunggu teleponnya nanti.", "Kalau siang, kapan saja bisa. Saya tunggu teleponnya.",
   "Ya, bisa. Rapatnya mau mulai jam berapa?", "Mohon maaf. Pagi hari saya sudah ada pertemuan lain.",
   "Kalau mulai jam dua siang, saya terbantu. Hanya saja ruang rapatnya belum pasti kosong.", "Terima kasih. Kalau begitu mulai jam dua siang, mohon kerja samanya.",
   "Rencananya selesai tengah hari. Kalau mulai jam dua siang, saya pasti bisa hadir.", "Itu sangat membantu. Kalau begitu mulai jam dua siang secara daring.",
   "Rina, bagian mana dari telepon kerja yang terasa sulit?", "Begitu. Ada yang kamu lakukan supaya terbiasa dengan bahasa hormat?", "Memang telepon sulit didengar. Kalau tidak tertangkap, biasanya bagaimana?",
   "Saya menyarankan mencatat ungkapan yang sering dipakai. Rina, bicaramu bagus.", "Begitu ya. Pertama, coba pakai satu ungkapan hari ini.",
   "Saya juga meminta dengan cara yang sama. Rina, bicaramu bagus.", "Itu cara yang bagus. Lawan bicara pun jadi tenang."],
  intent=[["Jawab, lalu tanya balik dengan hormat", "Bilang minggu ini sedang longgar"], ["Jawab bisa hadir, lalu tanya soal bahan", "Tolak halus, lalu tawarkan hari Rabu"],
   ["Terima dengan sopan", "Ulangi katanya, lalu tanya kapan menelepon"], ["Buka telepon dengan sopan", "Sebut namamu dan keperluanmu"],
   ["Minta mulai jam sepuluh pagi", "Tanya dulu keinginannya"], ["Tawarkan jam lain", "Ulangi yang kamu dengar, lalu tanya selesainya"],
   ["Tawarkan rapat daring", "Bilang kamu yang memeriksa ruangannya"], ["Tutup telepon dengan sopan", "Pastikan jamnya, lalu tutup"],
   ["Cerita kesulitanmu dengan bahasa hormat", "Bilang suaranya sulit didengar"], ["Jawab, lalu tanya Sensei", "Jawab singkat"], ["Jawab, lalu tanya Sensei", "Jawab singkat"]]),
 en=dict(title="Today you arrange a meeting time in polite business Japanese.", call=["Calling アンディさん", "アンディさん plays a contact at a partner company. The answers may surprise you."],
  card=["You call the partner company", "Settle next week's meeting time. Confirm:", "What time it starts", "He can attend"], redo="Repeat the call",
  mean=["Hello everyone. Have work or studies been busy lately?", "I have many meetings this week too, so I am rushing about.", "That is good. Let us prepare while there is time.",
   "Today we practise arranging a work schedule. Min, please ask Andi about next week.",
   "Andi, about next week's meeting, when would suit you?", "Tuesday is free for me. How about you, Min?", "I am sorry. I have a business trip on Tuesday.",
   "I see. Rina, how is your schedule next week?",
   "I will prepare the materials. Shall we fix the exact time by phone?", "Wednesday. I will check. Shall we fix the exact time by phone?",
   "Then I will wait for your call later.", "Any time in the afternoon is fine. I will wait for your call.",
   "Yes, I can talk. What time shall we start the meeting?", "I am very sorry. I have another meeting in the morning.",
   "From two in the afternoon would help. Only, I do not yet know whether the meeting room is free.", "Thank you. Then from two in the afternoon. I look forward to it.",
   "It should end at noon. From two in the afternoon I can certainly attend.", "That helps a lot. Then online from two in the afternoon, please.",
   "Rina, what do you find hard about work calls?", "I see. Do you do anything to get used to honorific speech?", "Calls are indeed hard to hear. What do you do when you miss something?",
   "I recommend noting down expressions you use often. Rina, you spoke well.", "I see. First, try using one of today's expressions.",
   "I ask in the same way. Rina, you spoke well.", "That is a good way. The other person feels reassured too."],
  intent=[["Answer, then ask back politely", "Say this week is calm"], ["Say you can attend, then ask about materials", "Decline gently, then offer Wednesday"],
   ["Accept politely", "Repeat the word, then ask when to call"], ["Open the call politely", "Give your name and reason"],
   ["Ask to start at ten in the morning", "Ask his preference first"], ["Offer another time", "Repeat what you heard, then ask when it ends"],
   ["Offer to meet online", "Say you will check the room"], ["Close the call politely", "Confirm the time, then close"],
   ["Talk about honorific speech", "Say the voice is hard to hear"], ["Answer, then ask Sensei", "Give a short answer"], ["Answer, then ask Sensei", "Give a short answer"]]),
 ja=dict(title="今日は敬語で会議の日程を調整します。", call=["アンディさんに電話します", "アンディさんは取引先の担当者です。"], card=["取引先に電話します", "来週の会議の時間を決めましょう。決めること：", "開始時間", "相手が出席できるか"], redo="電話をもう一度"))

L["radio"] = dict(level=1, speed=1.12, big="意見を述べる", said=[
 "皆さん、こんにちは。最近、何もしない時間を持てていますか。", "私は、朝の十分間だけは何もしないと決めているんですよ。", "そういう方は多いようですね。今日はまさにその話をしましょう。",
 "今日のテーマは、時間の余裕です。ミンさん、アンディさんに意見を聞いてみてください。",
 "アンディさん、便利な道具が増えたのに、なぜ私たちは忙しいままなんでしょうか。", "空いた時間を、すぐ別の予定で埋めてしまうからではないでしょうか。ミンさんはどう思いますか。",
 "私は、他人と比べて焦ってしまうことも一因だと思います。", "なるほど、一理ありますね。リナさんはどうお考えですか。",
 "私は予定のない日をあらかじめ決めています。実は今、ラジオ番組でこのテーマを扱っているんですよ。", "それは面白い視点ですね。実は今、ラジオ番組でこのテーマを扱っているんですよ。",
 "よろしければ、リスナーとして電話で意見を聞かせてください。", "リスナーの意見を紹介する番組です。ぜひ電話で意見を聞かせてください。",
 "お電話ありがとうございます。では早速ですが、時間の余裕を生むには、何が必要だとお考えですか。", "なるほど。ただ、量を減らしたくても減らせない方も多いのではないでしょうか。",
 "私も同感です。とはいえ、何もしないことに罪悪感を覚える方もいるようですが。", "おっしゃるとおりですね。貴重なご意見をありがとうございました。",
 "例えば、子育てや介護をされている方です。そうした方にこそ、周囲の支えが必要ですね。", "休息も仕事の一部、ですか。非常に示唆に富むご意見ですね。ありがとうございました。",
 "リナさん、意見を述べるとき、心がけていることはありますか。", "いい心がけですね。では、反対意見を言われたときは、どう対応しますか。", "そうですか。苦手だと感じるのは、どんなときですか。",
 "私も、まず相手の話を最後まで聞くようにしています。リナさん、よく話せましたね。", "そういうときは、少し考えさせてください、と言えば十分ですよ。",
 "私も今でも緊張しますよ。リナさん、よく話せましたね。", "それは慣れの問題ですから、焦らなくても大丈夫ですよ。"],
 turns=[
 ["ええ、意識して作るようにしています。先生はいかがですか。", "いえ、予定に追われてばかりです。"],
 ["私も予定を詰め込みすぎるせいだと思います。アンディさんは、どう対処していますか。", "私はむしろ、忙しさを楽しんでいる人も多いのではないかと思います。"],
 ["そうなんですか。それは興味深いですね。", "ラジオ番組、ですか。どのような番組なんでしょうか。"],
 ["もしもし、番組をいつも拝聴しております。今、お話ししてもよろしいでしょうか。", "もしもし、リナと申します。今日のテーマについて、意見を申し上げたいのですが。"],
 ["仕事の量そのものを減らすべきだと考えます。", "何もしない時間を認める気持ちではないでしょうか。司会者さんはどうお考えですか。"],
 ["でしたら、せめて休むことを予定に入れてはいかがでしょうか。", "減らせない、とおっしゃいますと、具体的にはどのような場合でしょうか。"],
 ["罪悪感を和らげるために、休息も仕事の一部だと捉えてはいかがでしょうか。", "それでも、休む勇気を持つことが大切だと思います。"],
 ["こちらこそ、ありがとうございました。失礼いたします。", "お話しできて光栄でした。これからも番組を楽しみにしております。"],
 ["結論を先に述べるようにしています。そのほうが伝わりやすいと思うからです。", "正直なところ、人前で話すのは苦手です。"],
 ["まず相手の意見を受け止めてから、自分の考えを述べます。先生ならどうなさいますか。", "黙ってしまうことが多いです。"],
 ["大勢の前で話すときです。先生は緊張なさいませんか。", "言葉がすぐに出てこないときです。"]],
 id=dict(title="Hari ini kamu menyampaikan pendapat tentang kelonggaran waktu.", call=["Menelepon acara radio", "アンディさん berperan sebagai pembawa acara. Tanggapannya bisa di luar dugaan."],
  card=["Kamu menelepon acara radio", "Sampaikan pendapatmu tentang kelonggaran waktu. Pastikan:", "Pendapatmu tersampaikan", "Pembawa acara menanggapinya"], redo="Ulangi teleponnya",
  mean=["Halo semuanya. Akhir-akhir ini sempat punya waktu tanpa melakukan apa-apa?", "Saya memutuskan sepuluh menit setiap pagi tidak melakukan apa-apa.", "Tampaknya banyak yang seperti itu. Hari ini kita bahas persis hal itu.",
   "Tema hari ini kelonggaran waktu. Min, coba tanyakan pendapat Andi.",
   "Andi, alat praktis makin banyak, tetapi mengapa kita tetap sibuk?", "Mungkin karena waktu yang kosong langsung kita isi dengan rencana lain. Menurut Min bagaimana?",
   "Menurut saya, rasa terburu-buru karena membandingkan diri dengan orang lain juga salah satu sebabnya.", "Begitu, ada benarnya. Bagaimana pendapat Rina?",
   "Saya menetapkan lebih dulu hari tanpa rencana. Sebenarnya tema ini sedang dibahas di acara radio saya.", "Itu sudut pandang yang menarik. Sebenarnya tema ini sedang dibahas di acara radio saya.",
   "Kalau berkenan, sampaikan pendapat Anda lewat telepon sebagai pendengar.", "Acaranya memperkenalkan pendapat pendengar. Silakan sampaikan pendapat Anda lewat telepon.",
   "Terima kasih sudah menelepon. Langsung saja, menurut Anda apa yang diperlukan agar waktu terasa longgar?", "Begitu. Tetapi bukankah banyak orang yang ingin mengurangi pekerjaan namun tidak bisa?",
   "Saya sependapat. Meski begitu, ada juga yang merasa bersalah bila tidak melakukan apa-apa.", "Benar sekali. Terima kasih atas pendapat Anda yang berharga.",
   "Misalnya orang yang mengasuh anak atau merawat keluarga. Justru mereka perlu dukungan orang sekitar.", "Istirahat juga bagian dari pekerjaan, ya. Pendapat yang sangat membuka pikiran. Terima kasih.",
   "Rina, waktu menyampaikan pendapat, apa yang selalu kamu perhatikan?", "Sikap yang bagus. Lalu bila ada yang menentang, bagaimana kamu menanggapinya?", "Begitu ya. Kapan kamu merasa paling sulit?",
   "Saya juga berusaha mendengarkan lawan bicara sampai selesai. Rina, bicaramu bagus.", "Pada saat seperti itu, cukup katakan: izinkan saya berpikir sebentar.",
   "Saya pun sampai sekarang masih tegang. Rina, bicaramu bagus.", "Itu soal kebiasaan, jadi tidak perlu terburu-buru."],
  intent=[["Jawab, lalu tanya balik dengan hormat", "Bilang kamu terus dikejar jadwal"], ["Setuju, lalu tanya cara dia mengatasinya", "Ajukan sudut pandang yang berbeda"],
   ["Tunjukkan kamu tertarik", "Ulangi katanya, lalu tanya acaranya"], ["Buka sebagai pendengar setia", "Sebut namamu dan keperluanmu"],
   ["Nyatakan pendapat dengan tegas", "Nyatakan pendapat, lalu tanya pembawa acara"], ["Ajukan usul lain", "Ulangi yang kamu dengar, lalu minta contoh"],
   ["Ajukan cara memandang istirahat", "Pertahankan pendapatmu"], ["Tutup dengan sopan", "Tutup dengan ucapan hangat"],
   ["Cerita kebiasaanmu dengan alasannya", "Bilang kamu kurang pandai bicara di depan orang"], ["Jawab, lalu tanya Sensei", "Jawab singkat"], ["Jawab, lalu tanya Sensei", "Jawab singkat"]]),
 en=dict(title="Today you give your opinion about having time to spare.", call=["Calling a radio programme", "アンディさん plays the host. The replies may surprise you."],
  card=["You call a radio programme", "Give your opinion about having time to spare. Make sure:", "Your opinion comes across", "The host responds to it"], redo="Repeat the call",
  mean=["Hello everyone. Have you had time to do nothing lately?", "I have decided to do nothing for ten minutes every morning.", "Many people seem to feel that way. That is exactly today's topic.",
   "Today's theme is time to spare. Min, please ask Andi for his opinion.",
   "Andi, we have more handy tools, so why are we still busy?", "Perhaps because we fill free time with other plans at once. What do you think, Min?",
   "I think feeling rushed from comparing ourselves with others is one cause too.", "I see, there is something in that. What is your view, Rina?",
   "I decide days with no plans in advance. In fact, my radio programme is covering this theme now.", "That is an interesting angle. In fact, my radio programme is covering this theme now.",
   "If you like, please call in as a listener and share your view.", "It is a programme that presents listeners' views. Please do call in.",
   "Thank you for calling. To start, what do you think is needed to create time to spare?", "I see. But many people cannot reduce their workload even if they want to, can they?",
   "I agree. Even so, some people seem to feel guilty about doing nothing.", "You are quite right. Thank you for your valuable opinion.",
   "For example, people raising children or caring for family. They are the ones who need support.", "Rest as part of work. A very thought-provoking view. Thank you.",
   "Rina, what do you keep in mind when you give an opinion?", "A good habit. How do you respond when someone disagrees?", "I see. When do you find it hard?",
   "I also try to hear the other person out first. Rina, you spoke well.", "At such times, saying please let me think a little is enough.",
   "I still get nervous even now. Rina, you spoke well.", "That comes with practice, so there is no need to hurry."],
  intent=[["Answer, then ask back politely", "Say you are always chased by plans"], ["Agree, then ask how he copes", "Offer a different angle"],
   ["Show interest", "Repeat the word, then ask about the programme"], ["Open as a regular listener", "Give your name and reason"],
   ["State your view firmly", "State your view, then ask the host"], ["Make another suggestion", "Repeat what you heard, then ask for an example"],
   ["Suggest a way to see rest", "Hold your view"], ["Close politely", "Close warmly"],
   ["Describe your habit with a reason", "Say you are not good at speaking in public"], ["Answer, then ask Sensei", "Give a short answer"], ["Answer, then ask Sensei", "Give a short answer"]]),
 ja=dict(title="今日は時間の余裕について意見を述べます。", call=["ラジオ番組に電話します", "アンディさんが司会者です。"], card=["ラジオ番組に電話します", "時間の余裕について意見を述べましょう。確かめること：", "意見が伝わる", "司会者が答える"], redo="電話をもう一度"))

sys.path.insert(0, os.getcwd())
from app.services.furigana import tokens  # noqa: E402

# Bacaan hasil analisis yang keliru untuk naskah ini, dibetulkan sesudah diperiksa satu per satu.
FIX = [("[私|わたくし]", "[私|わたし]"), ("[何時|いつ]", "[何時|なんじ]"), ("[一度|ひとたび]", "[一度|いちど]"), ("[四|よん][時|じ]", "[四時|よじ]"),
       ("[十|じゅう][分間|ふんかん]", "[十分間|じゅっぷんかん]"), ("[一|いち][回|かい]", "[一回|いっかい]"), ("[六|ろく][個|こ]", "[六個|ろっこ]"),
       ("[十|じゅう][個|こ]", "[十個|じゅっこ]"), ("[何|なん]", "[何|なに]"), ("[方|ほう]にこそ", "[方|かた]にこそ")]

def ruby(text):
    s = "".join("[%s|%s]" % (t["s"], t["r"]) if t["r"] else t["s"] for t in tokens(text))
    for a, b in FIX:
        s = s.replace(a, b)
    return re.sub(r"\[(.)曜\|(.{1,3})よう\]\[日\|ひ\]", r"[\1曜日|\2ようび]", s)

U = "http://127.0.0.1:50021"
def req(path, query=None, body=None):
    url = U + path + ("?" + urllib.parse.urlencode(query) if query else "")
    data = None if query is None else (json.dumps(body).encode() if body is not None else b"")
    return urllib.request.urlopen(urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"}, method="GET" if query is None else "POST")).read()

sound = len(sys.argv) > 1 and sys.argv[1] == "suara"
only = sys.argv[2:]
old = json.load(open(OUT)) if os.path.exists(OUT) else {}
if sound:
    sp = json.loads(req("/speakers"))
    ID = {k: next(st["id"] for s in sp if s["name"] == n for st in s["styles"] if st["name"] == "ノーマル") for k, n in dict(s="玄野武宏", m="冥鳴ひまり", a="青山龍星").items()}
out = {}
for talk, d in L.items():
    assert len(d["said"]) == len(SAID) and len(d["turns"]) == len(TURNS), talk
    for lang in ("id", "en"):
        assert len(d[lang]["mean"]) == len(SAID) and len(d[lang]["intent"]) == len(TURNS), (talk, lang)
    seconds = dict(old.get(talk, {}).get("seconds", {}))
    if sound and (not only or talk in only):
        os.makedirs("%s/%s" % (SOUND, talk), exist_ok=True)
        for k, t in zip(SAID, d["said"]):
            t = re.sub("方(?=[はもでに])", "かた", t)  # mesin membacanya ほう
            q = json.loads(req("/audio_query", {"text": t, "speaker": ID[k[0]]}))
            q.update(speedScale=d["speed"], intonationScale=1.15, prePhonemeLength=0.08, postPhonemeLength=0.15, outputSamplingRate=24000, outputStereo=False)
            w = wave.open(io.BytesIO(req("/synthesis", {"speaker": ID[k[0]]}, q)))
            pcm = w.readframes(w.getnframes())
            seconds[k] = round(len(pcm) / 2 / 24000, 2)
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", "-", "-af", "volume=1.4,alimiter=limit=.9", "-ar", "44100", "-c:a", "libmp3lame", "-b:a", "64k", "%s/%s/%s.mp3" % (SOUND, talk, k)], input=pcm, check=True)
            print(talk, k, seconds[k], q["kana"][:60])
    out[talk] = dict(level=d["level"], big=ruby(d["big"]), said=dict(zip(SAID, map(ruby, d["said"]))), turns={k: [ruby(a), ruby(b)] for k, (a, b) in zip(TURNS, d["turns"])}, seconds=seconds,
                     text={lang: dict(title=d[lang]["title"], call=d[lang]["call"], card=d[lang]["card"], redo=d[lang]["redo"],
                                      **({} if lang == "ja" else dict(mean=dict(zip(SAID, d[lang]["mean"])), intent=dict(zip(TURNS, d[lang]["intent"])))))
                           for lang in ("id", "en", "ja")})
json.dump(out, open(OUT, "w"), ensure_ascii=False, indent=1)
print("ditulis", OUT)
