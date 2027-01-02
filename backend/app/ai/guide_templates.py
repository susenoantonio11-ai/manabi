"""Tanya jawab siap pakai chat mengambang マナビ先生 untuk tamu (docs/205). Tidak memanggil AI, jadi tidak memakai token.

Setiap topik punya pertanyaan yang tampil sebagai tombol, jawaban, dan kata pencocok. Bahasa Indonesia, Inggris, dan Jepang
ditulis di berkas ini, sembilan bahasa lain di `app/data/guide/<kode>.txt`. Isinya mengikuti FACTS di `site_guide.py`: alur
atau fitur situs berubah = ubah FACTS dan jawabannya di semua bahasa.

Kata pencocok (`match`), satu frasa per koma. Semua kata di satu frasa harus ada di pertanyaan, urutannya bebas, dan
frasa dengan kata lebih banyak lebih kuat. Kata berhuruf latin dicocokkan per kata tanpa tanda diakritik (akhiran dan salah
ketik kecil boleh), tulisan lain (Jepang, Thai, Khmer, Myanmar, dan seterusnya) dicocokkan sebagai potongan teks.
"""
import re
import unicodedata
from dataclasses import dataclass
from difflib import SequenceMatcher
from functools import cache
from pathlib import Path

JLPT = {"id": "Persiapan & Simulasi Ujian JLPT", "en": "Persiapan & Simulasi Ujian JLPT", "ja": "JLPT 試験対策・模擬試験"}
JFT = {"id": "Persiapan & Simulasi Ujian JFT", "en": "Persiapan & Simulasi Ujian JFT", "ja": "JFT 試験対策・模擬試験"}


@dataclass(frozen=True)
class Topic:
    ask: dict[str, str]
    reply: dict[str, str]
    match: str
    links: tuple[str, ...] = ()
    next: tuple[str, ...] = ()


def _t(id: str, en: str, ja: str) -> dict[str, str]:  # noqa: A002
    return {"id": id, "en": en, "ja": ja}


TOPICS: dict[str, Topic] = {
    # Percakapan pembuka
    "hello": Topic(
        _t("Halo, Sensei!", "Hello, Sensei!", "先生、こんにちは！"),
        _t("Halo! Saya Manabi Sensei. Kamu bisa bertanya tentang program, cara mendaftar, simulasi ujian, atau dasar bahasa Jepang.",
           "Hello! I'm Manabi Sensei. You can ask about the programs, signing up, the exam simulations, or the basics of Japanese.",
           "こんにちは！マナビ先生です。プログラム、登録方法、模擬試験、日本語の基礎について聞いてください。"),
        "halo, hallo, hai, hello, hi, hey, selamat pagi, selamat siang, selamat sore, selamat malam, assalamualaikum, こんにちは, おはよう, こんばんは, はじめまして",
        next=("start", "programs", "signup")),
    "thanks": Topic(
        _t("Terima kasih, Sensei!", "Thank you, Sensei!", "先生、ありがとうございます！"),
        _t("Sama-sama! Dalam bahasa Jepang: **どういたしまして** (dō itashimashite). Ada lagi yang ingin kamu tanyakan?",
           "You're welcome! In Japanese: **どういたしまして** (dō itashimashite). Is there anything else you'd like to ask?",
           "**どういたしまして**！ほかにも聞きたいことはありますか？"),
        "terima kasih, makasih, trims, thanks, thank you, arigatou, ありがとう",
        next=("start", "classroom", "exam")),
    "who": Topic(
        _t("Siapa Manabi Sensei?", "Who is Manabi Sensei?", "マナビ先生とは？"),
        _t("Saya Manabi Sensei, pemandu di situs MANABI. Untuk pengunjung tanpa akun, jawaban di chat ini sudah disiapkan dan bukan dari AI. Di ruang kelas, saya juga menemani siswa lewat video, papan, dan chat.",
           "I'm Manabi Sensei, your guide on the MANABI site. For visitors without an account, the answers in this chat are prepared in advance and don't come from AI. In the classroom I also help students through videos, the board, and chat.",
           "MANABIをご案内するマナビ先生です。アカウントなしの方には、AIではなく、前もって用意した答えをお返ししています。教室では、動画、黒板、チャットで学習を手伝います。"),
        "kamu siapa, siapa sensei, siapa manabi, siapa anda, who are you, who sensei, kamu robot, kamu ai, are you ai, are you robot, apakah ini ai, kamu manusia, real person, are you human, 人間, あなた 誰, 先生 誰, マナビ先生とは, AIです",
        next=("about", "classroom", "start")),
    # Tentang MANABI
    "about": Topic(
        _t("Apa itu MANABI?", "What is MANABI?", "MANABIとは何ですか？"),
        _t("MANABI adalah situs belajar bahasa Jepang, dari pemula sampai N1. Isinya enam kelas, Smart Classroom, persiapan dan simulasi ujian, flashcard, serta bacaan berita asli. Tampilannya tersedia dalam bahasa Indonesia, Inggris, dan Jepang.",
           "MANABI is a site for learning Japanese, from beginner to N1. It has six classes, the Smart Classroom, exam preparation and simulations, flashcards, and real news to read. The site is available in Indonesian, English, and Japanese.",
           "MANABIは、初心者からN1まで学べる日本語学習サイトです。六つのクラス、Smart Classroom、試験対策と模擬試験、フラッシュカード、本物のニュースの読み物があります。画面はインドネシア語、英語、日本語に対応しています。"),
        "apa itu manabi, apa manabi, tentang manabi, manabi itu, what is manabi, about manabi, manabi とは, MANABI 何, このサイト",
        ("program",), ("programs", "start", "price")),
    "start": Topic(
        _t("Saya pemula, mulai dari mana?", "I'm a beginner. Where do I start?", "初心者です。何から始めますか？"),
        _t("Mulailah dari **Introduce to Japanese**. Kelas ini untuk pemula yang belum bisa membaca huruf Jepang: hiragana dan katakana dulu, lalu pelajaran harian sampai 65 hari. Dua materi pertama di setiap level bisa dicoba tanpa akun.",
           "Start with **Introduce to Japanese**. It's for beginners who can't read Japanese yet: hiragana and katakana first, then daily lessons over 65 days. You can try the first two lessons of each level without an account.",
           "**Introduce to Japanese** から始めましょう。まだ日本語の文字が読めない方のためのクラスです。ひらがなとカタカナから始めて、65日間のレッスンに進みます。各レベルの最初の二つのレッスンは、アカウントなしで試せます。"),
        "pemula, mulai dari mana, mulai mana, dari nol, baru belajar, belum bisa, belajar dari awal, beginner, where start, start learning, from zero, new to japanese, 初心者, 何から, どこから, 始め たい, はじめて",
        ("intro", "curriculum"), ("trial", "scripts", "signup")),
    "programs": Topic(
        _t("Program apa saja di MANABI?", "What programs does MANABI have?", "MANABIにはどんなプログラムがありますか？"),
        _t(f"Ada lima program yang bisa dipilih:\n\n**{JLPT['id']}**, N5 sampai N1.\n**{JFT['id']}**, untuk yang bersiap bekerja dan tinggal di Jepang.\n**Japanese for Daily Life**, percakapan sehari-hari.\n**Business Japanese**, bahasa Jepang di tempat kerja.\n**Kanji & Vocabulary Master Class**, kanji dan kosakata bertahap N5 sampai N1.\n\nSatu program yang aktif membuka semua fitur belajar.",
           f"There are five programs to choose from:\n\n**{JLPT['en']}** (JLPT preparation and simulation), N5 to N1.\n**{JFT['en']}** (JFT preparation and simulation), for people getting ready to work and live in Japan.\n**Japanese for Daily Life**, everyday conversation.\n**Business Japanese**, Japanese at work.\n**Kanji & Vocabulary Master Class**, kanji and vocabulary step by step from N5 to N1.\n\nOne active program opens every learning feature.",
           f"選べるプログラムは五つです。\n\n**{JLPT['ja']}**：N5からN1まで。\n**{JFT['ja']}**：日本で働き、暮らす準備をする方へ。\n**Japanese for Daily Life**：日常会話。\n**Business Japanese**：仕事の日本語。\n**Kanji & Vocabulary Master Class**：N5からN1までの漢字と語彙。\n\n一つのプログラムが有効になると、すべての学習機能が使えます。"),
        "program, programs, kursus, course, courses, kelas apa saja, ada kelas apa, what classes, which class, pilih program, fitur, features, プログラム, コース, どんな クラス, 機能",
        ("program",), ("start", "signup", "price")),
    "signup": Topic(
        _t("Bagaimana cara mendaftar?", "How do I sign up?", "どうやって登録しますか？"),
        _t("Buka halaman **Daftar**, lalu isi nama, email, dan kata sandi. ID Siswa (diawali MNB-) terbit saat program pertamamu aktif, dan kamu masuk memakai ID itu untuk membuka semua fitur belajar. Program belum bisa diaktifkan sendiri lewat situs, jadi hubungi pengelola MANABI.",
           "Open the **Sign up** page and fill in your name, email, and password. Your Student ID (starting with MNB-) is issued when your first program becomes active, and you sign in with it to open every learning feature. Programs can't be activated on the site yet, so please contact the MANABI team.",
           "**新規登録**のページで、名前、メール、パスワードを入力してください。最初のプログラムが有効になると、MNB- で始まる学生IDが発行され、そのIDでログインするとすべての学習機能が使えます。プログラムの有効化はまだサイトではできないため、MANABIの運営者にご連絡ください。"),
        "daftar, mendaftar, pendaftaran, registrasi, buat akun, bikin akun, gabung, ikut kelas, sign up, signup, register, registration, create account, join, enroll, 登録, 申し込, アカウント 作, 入会",
        ("register",), ("student_id", "price", "programs")),
    "add_program": Topic(
        _t("Bagaimana mengaktifkan atau menambah program?", "How do I activate or add a program?", "プログラムを有効にする、追加するには？"),
        _t("Mengaktifkan atau menambah program belum bisa dilakukan lewat situs. Silakan hubungi pengelola MANABI. Satu akun tetap memiliki satu ID Siswa untuk semua programnya.",
           "Activating or adding a program isn't possible on the site yet. Please contact the MANABI team. One account keeps one Student ID for all its programs.",
           "プログラムの有効化や追加は、まだサイトではできません。MANABIの運営者にご連絡ください。学生IDは、一つのアカウントに一つです。"),
        "tambah program, ganti program, pindah program, aktifkan program, aktivasi program, mengaktifkan program, program baru, add program, activate program, change program, プログラム 追加, プログラム 有効, プログラム 変更",
        next=("student_id", "programs", "price")),
    "student_id": Topic(
        _t("Apa itu ID Siswa?", "What is a Student ID?", "学生IDとは何ですか？"),
        _t("ID Siswa adalah nomor tetap yang diawali **MNB-**. ID ini terbit saat program pertamamu aktif, dan satu akun hanya punya satu. Masuk memakai ID Siswa dan kata sandinya untuk membuka fitur belajar.",
           "A Student ID is a permanent number starting with **MNB-**. It's issued when your first program becomes active, and each account has only one. Sign in with your Student ID and password to open the learning features.",
           "学生IDは、**MNB-** で始まる変わらない番号です。最初のプログラムが有効になると発行され、一つのアカウントに一つだけです。学生IDとパスワードでログインすると、学習機能が使えます。"),
        "id siswa, student id, nomor siswa, mnb, 学生ID, 学生 番号",
        ("login",), ("signup", "login", "password")),
    "login": Topic(
        _t("Bagaimana cara masuk ke akun?", "How do I sign in?", "ログインするには？"),
        _t("Buka halaman **Masuk**, lalu tulis email atau ID Siswa dan kata sandimu. Untuk membuka fitur belajar, masuklah memakai ID Siswa.",
           "Open the **Sign in** page and enter your email or Student ID and your password. To open the learning features, sign in with your Student ID.",
           "**ログイン**のページで、メールまたは学生IDとパスワードを入力してください。学習機能を使うには、学生IDでログインしてください。"),
        "login, log in, sign in, cara masuk, masuk akun, tidak bisa masuk, gagal masuk, cannot login, ログイン",
        ("login",), ("student_id", "password", "signup")),
    "password": Topic(
        _t("Saya lupa kata sandi", "I forgot my password", "パスワードを忘れました"),
        _t("Mengatur ulang kata sandi lewat email belum tersedia. Silakan hubungi pengelola MANABI. Jangan menulis kata sandimu di chat ini.",
           "Resetting your password by email isn't available yet. Please contact the MANABI team. Don't write your password in this chat.",
           "メールでのパスワード再設定は、まだ使えません。MANABIの運営者にご連絡ください。このチャットにはパスワードを書かないでください。"),
        "lupa sandi, lupa password, lupa kata sandi, reset password, reset sandi, ganti password, ganti sandi, forgot password, change password, sandi, password, パスワード",
        ("login",), ("login", "student_id")),
    "price": Topic(
        _t("Apakah ada biayanya?", "Does it cost anything?", "料金はかかりますか？"),
        # {price} diisi server dari program_packages, harga tidak pernah ditulis di sini
        _t("{price}", "{price}", "{price}"),
        "biaya, harga, bayar, berbayar, pembayaran, gratis, tarif, langganan, mahal, murah, diskon, promo, price, pricing, cost, free, pay, payment, fee, subscription, how much, 料金, 無料, 有料, いくら, 費用, 値段, 支払",
        ("program",), ("programs", "trial", "signup")),
    "trial": Topic(
        _t("Bisakah mencoba tanpa akun?", "Can I try it without an account?", "アカウントなしで試せますか？"),
        _t("Bisa. Tanpa akun kamu bisa masuk ke ruang keenam kelas dan membuka dua materi pertama di setiap level, yang bertanda \"Contoh\". Di beranda kamu juga bisa menulis huruf Jepang di papan dan mencoba satu contoh soal ujian.",
           "Yes. Without an account you can enter the room of all six classes and open the first two lessons of each level, marked as samples. On the home page you can also write Japanese characters on the board and try one sample exam question.",
           "はい。アカウントなしでも六つのクラスの教室に入り、各レベルの最初の二つのレッスンを見本として開けます。ホームでは、黒板に文字を書いたり、試験の例題を一つ解いたりできます。"),
        "coba tanpa akun, tanpa akun, tanpa daftar, tanpa mendaftar, mencoba, coba dulu, contoh pelajaran, coba gratis, trial, try without, without account, demo, sample lesson, 体験, 試せ, 試し, アカウントなし, 登録なし",
        ("intro", "kanji"), ("start", "classroom", "signup")),
    "official": Topic(
        _t("Apakah MANABI resmi dari penyelenggara ujian?", "Is MANABI an official exam provider?", "MANABIは試験の公式サイトですか？"),
        _t("Bukan. MANABI tidak berafiliasi dengan penyelenggara JLPT dan JFT. Simulasinya adalah latihan, bukan ujian resmi, dan tidak memberi sertifikat resmi. Pendaftaran ujian resmi dilakukan lewat penyelenggaranya.",
           "No. MANABI isn't affiliated with the organisers of the JLPT or the JFT. The simulations are practice, not official exams, and don't give an official certificate. You register for the official exam through its organiser.",
           "いいえ。MANABIはJLPTやJFTの主催者とは関係がありません。模擬試験は練習で、公式の試験ではなく、公式の証明書も出ません。公式試験の申し込みは、主催者のサイトで行ってください。"),
        "resmi, ujian resmi, afiliasi, penyelenggara, official, affiliated, daftar ujian jlpt, daftar jlpt, pendaftaran jlpt, daftar jft, jadwal ujian, kapan ujian, exam date, register jlpt, 公式, 主催, 試験 申し込, 試験 日程",
        ("exam",), ("exam", "certificate", "jlpt_levels")),
    "guarantee": Topic(
        _t("Apakah dijamin lulus ujian?", "Do you guarantee I'll pass?", "合格は保証されますか？"),
        _t("Tidak ada jaminan lulus, dan kami tidak menjanjikannya. Yang bisa kamu pakai adalah simulasi berwaktu, analisis bagian yang lemah, dan pembahasan soal yang salah, supaya kamu tahu apa yang perlu dipelajari lagi.",
           "There's no guarantee, and we don't promise one. What you can use are timed simulations, an analysis of your weak areas, and reviews of the questions you got wrong, so you know what to study next.",
           "合格の保証はありません。時間を計る模擬試験、苦手な分野の分析、間違えた問題の解説を使って、次に学ぶことを見つけてください。"),
        "jaminan lulus, dijamin lulus, garansi, pasti lulus, guarantee, guaranteed pass, 合格 保証, 必ず 合格",
        ("exam",), ("exam", "exam_tips")),
    "certificate": Topic(
        _t("Apakah ada sertifikat?", "Is there a certificate?", "修了証はありますか？"),
        _t("Sertifikat kelulusan program belum tersedia dan akan hadir nanti. MANABI juga tidak mengeluarkan sertifikat resmi JLPT atau JFT, karena itu hanya dari penyelenggara ujiannya.",
           "A certificate of completion isn't available yet and will come later. MANABI also doesn't issue official JLPT or JFT certificates, because those only come from the exam organisers.",
           "修了証はまだありません。今後ご用意する予定です。JLPTやJFTの公式の証明書は試験の主催者だけが発行するもので、MANABIからは出ません。"),
        "sertifikat, sertifikasi, ijazah, piagam, certificate, certification, diploma, 証明書, 修了証, 認定書",
        next=("official", "my_learning", "exam")),
    "contact": Topic(
        _t("Bagaimana menghubungi pengelola?", "How do I contact the team?", "運営者に連絡するには？"),
        _t("Halaman kontak belum tersedia di situs, dan saya belum punya alamat atau nomor yang bisa diberikan. Kalau kamu sudah punya kontak pengelola MANABI, silakan hubungi lewat sana.",
           "There's no contact page on the site yet, and I don't have an address or number to give you. If you already have a contact at MANABI, please use that.",
           "お問い合わせページはまだなく、ご案内できる連絡先もありません。MANABIの運営者の連絡先をすでにお持ちの場合は、そちらへお願いします。"),
        "kontak, hubungi, menghubungi, whatsapp, wa admin, nomor admin, admin, telepon, email manabi, alamat, contact, phone, support, customer service, 連絡, 問い合わせ, 電話",
        next=("signup", "password", "about")),
    "language": Topic(
        _t("Bahasa apa saja yang tersedia?", "Which languages are available?", "何語で使えますか？"),
        _t("Tampilan situs tersedia dalam bahasa **Indonesia, Inggris, dan Jepang**, diganti lewat pilihan bahasa di bagian atas halaman. Di kelas Kanji dan Vocabulary, arti kata bisa dipilih dari 12 bahasa. Chat ini juga menjawab dalam 12 bahasa.",
           "The site is available in **Indonesian, English, and Japanese**. Switch with the language menu at the top of the page. In the Kanji and Vocabulary classes, you can choose the meaning from 12 languages. This chat answers in 12 languages too.",
           "画面は**インドネシア語、英語、日本語**で使えます。ページ上部の言語メニューで切り替えてください。漢字と語彙のクラスでは、意味を12の言語から選べます。このチャットも12の言語でお答えします。"),
        "ganti bahasa, pilihan bahasa, bahasa apa saja, bahasa inggris, bahasa indonesia, change language, which languages, in english, 言語, 何語, 英語, インドネシア語",
        next=("about", "classroom")),
    "voice": Topic(
        _t("Bisakah berbicara langsung dengan Sensei?", "Can I talk with Sensei by voice?", "先生と声で話せますか？"),
        _t("Bisa. Tekan tombol kuning **Bicara langsung dengan Sensei** di chat ini, izinkan mikrofon, lalu bicara. Suara Sensei tersedia dalam bahasa Indonesia, Inggris, Jepang, Korea, Vietnam, dan Spanyol. Browsernya harus punya pengenal suara, misalnya Chrome.",
           "Yes. Press the yellow **Talk with Sensei** button in this chat, allow the microphone, then speak. Sensei's voice is available in Indonesian, English, Japanese, Korean, Vietnamese, and Spanish. Your browser needs speech recognition, for example Chrome.",
           "はい。このチャットの黄色いボタン**先生と声で話す**を押し、マイクを許可して話してください。先生の声は、インドネシア語、英語、日本語、韓国語、ベトナム語、スペイン語に対応しています。Chromeなど、音声認識のあるブラウザが必要です。"),
        "bicara langsung, bicara dengan sensei, berbicara dengan sensei, ngobrol suara, percakapan suara, mikrofon, talk with sensei, speak with sensei, by voice, voice chat, microphone, 声で話, マイク, 音声で",
        next=("language", "classroom", "listening")),
    # Kelas dan fitur
    "classroom": Topic(
        _t("Apa itu Smart Classroom?", "What is the Smart Classroom?", "Smart Classroomとは？"),
        _t("**Smart Classroom** adalah ruang belajar di setiap kelas. Di dalamnya ada papan interaktif, video atau papan bersuara dari Manabi Sensei, latihan, kamus, dan catatan yang bisa ditulis tangan. Buka salah satu kelas untuk mencobanya.",
           "The **Smart Classroom** is the study room inside every class. It has an interactive board, videos or narrated boards from Manabi Sensei, practice, a dictionary, and notes you can write by hand. Open a class to try it.",
           "**Smart Classroom**は、各クラスにある学習ルームです。動く黒板、マナビ先生の動画や音声つきの黒板、練習、辞書、手書きのノートがあります。クラスを開いて試してください。"),
        "smart classroom, ruang kelas, classroom, papan tulis, smartboard, video sensei, video pelajaran, video lesson, スマートクラスルーム, 教室, 黒板, 動画",
        ("intro", "grammar"), ("trial", "my_learning", "grammar")),
    "kanji": Topic(
        _t("Bagaimana belajar kanji di MANABI?", "How do I learn kanji on MANABI?", "MANABIでの漢字の学び方は？"),
        _t("Di **Kanji & Vocabulary Master Class** kanji disusun bertahap dari N5 sampai N1, dengan urutan goresan dan asal-usulnya. Untuk mengingat dengan cepat, ada **Kanji Flashcard** di menu Jelajahi: 50 kanji per paket, dan jadwal ulangnya diatur otomatis. Levelnya perkiraan, bukan daftar resmi.",
           "**Kanji & Vocabulary Master Class** goes step by step from N5 to N1, with stroke order and the origin of the characters. For quick memorising there's **Kanji Flashcard** in the Explore menu: 50 kanji per pack, with reviews scheduled for you. Levels are estimates, not an official list.",
           "**Kanji & Vocabulary Master Class**では、N5からN1まで順番に、書き順と字源も学べます。早く覚えたいときは、メニューの**Kanji Flashcard**をどうぞ。一つのパックは50字で、復習の予定は自動で決まります。レベルは目安で、公式のリストではありません。"),
        "kanji, belajar kanji, hafal kanji, menghafal kanji, urutan goresan, stroke order, learn kanji, memorize kanji, 漢字, 書き順",
        ("kanji",), ("flashcard", "scripts", "vocabulary")),
    "flashcard": Topic(
        _t("Bagaimana cara kerja flashcard?", "How do the flashcards work?", "フラッシュカードの使い方は？"),
        _t("Ada **Kanji Flashcard** dan **Vocabulary Flashcard** di menu Jelajahi. Kartunya terbalik sendiri, kamu menjawab Lupa atau Ingat, lalu jadwal ulangnya diatur otomatis. Setiap paket berisi 50 kartu.",
           "There are **Kanji Flashcard** and **Vocabulary Flashcard** in the Explore menu. The card flips by itself, you answer Forgot or Remembered, and the next review is scheduled for you. Each pack has 50 cards.",
           "メニューに**Kanji Flashcard**と**Vocabulary Flashcard**があります。カードは自動で裏返ります。「忘れた」か「覚えた」で答えると、次の復習日が自動で決まります。一つのパックは50枚です。"),
        "flashcard, flash card, kartu, hafalan, menghafal, memorize, memorise, フラッシュカード, 単語帳, 暗記",
        ("kanji", "vocabulary"), ("kanji", "vocabulary", "trial")),
    "vocabulary": Topic(
        _t("Bagaimana menambah kosakata?", "How do I build my vocabulary?", "語彙を増やすには？"),
        _t("Di **Kanji & Vocabulary Master Class** kamu belajar 10 kata per pertemuan, lengkap dengan bacaan, arti, dan cara memakainya. Kata yang sudah dipelajari bisa diulang lewat Vocabulary Flashcard. Level katanya perkiraan.",
           "In **Kanji & Vocabulary Master Class** you learn 10 words per lesson, with the reading, meaning, and how to use them. You can review words with Vocabulary Flashcard. Word levels are estimates.",
           "**Kanji & Vocabulary Master Class**では、一回に10語ずつ、読み方、意味、使い方を学びます。学んだ言葉はVocabulary Flashcardで復習できます。レベルは目安です。"),
        "kosakata, kosa kata, kotoba, vocab, vocabulary, goi, learn words, 語彙, 単語, ことば",
        ("vocabulary",), ("flashcard", "kanji", "reading")),
    "grammar": Topic(
        _t("Bagaimana belajar tata bahasa?", "How do I learn grammar?", "文法はどう学べますか？"),
        _t("Di **Grammar Master Class** setiap pola kalimat dibahas dari arti, bentuk, dan contohnya, lalu dilanjutkan latihan. Kurikulumnya memakai empat buku dari N4 sampai N1, berisi 505 pola. Levelnya perkiraan, bukan daftar resmi.",
           "In **Grammar Master Class** each pattern is explained through its meaning, form, and examples, followed by practice. The curriculum uses four books from N4 to N1 with 505 patterns. Levels are estimates, not an official list.",
           "**Grammar Master Class**では、文型ごとに意味、形、例文を学び、そのあと練習します。カリキュラムはN4からN1までの四冊、505の文型です。レベルは目安で、公式のリストではありません。"),
        "grammar, tata bahasa, bunpou, bunpo, pola kalimat, sentence pattern, 文法, 文型",
        ("grammar",), ("wa_ga", "classroom", "exam")),
    "reading": Topic(
        _t("Apakah ada latihan membaca?", "Is there reading practice?", "読む練習はありますか？"),
        _t("Ada. **Reading Master Class** melatih cara memahami bacaan, dan di menu Jelajahi ada **Artikel & Bacaan** yang berisi berita asli berbahasa Jepang.",
           "Yes. **Reading Master Class** trains you to understand passages, and the Explore menu has **Articles & Reading** with real news in Japanese.",
           "はい。**Reading Master Class**で文章の読み方を練習できます。メニューの**記事と読み物**では、本物の日本語ニュースが読めます。"),
        "dokkai, membaca, bacaan, reading, artikel, berita, news, article, 読解, 読む, 読み物, ニュース",
        ("reading",), ("vocabulary", "listening", "exam")),
    "listening": Topic(
        _t("Bagaimana melatih mendengar dan percakapan?", "How do I practise listening and conversation?", "聞く練習や会話の練習は？"),
        _t("Lewat **Daily Conversation Class**. Kamu mendengar percakapan sehari-hari, membaca naskahnya, lalu menirukan kalimatnya.",
           "With **Daily Conversation Class**. You listen to everyday conversations, read the script, and then repeat the sentences.",
           "**Daily Conversation Class**をどうぞ。日常の会話を聞き、スクリプトを読み、文をまねて話します。"),
        "choukai, chokai, mendengar, mendengarkan, listening, percakapan, kaiwa, conversation, berbicara, speaking, ngobrol, 聴解, 会話, 聞く, 聞き取り, 話す",
        ("choukai",), ("phrases", "vocabulary", "exam")),
    "curriculum": Topic(
        _t("Seperti apa kurikulumnya?", "What does the curriculum look like?", "カリキュラムの内容は？"),
        _t("Kurikulum **Introduce to Japanese** berlangsung 65 hari atau 13 minggu, dengan 36 pertemuan huruf, 228 kanji, dan empat gerbang penilaian. Setelah itu ada buku tata bahasa N4, N3, N2, dan N1. Penjelasannya terbuka untuk semua orang, isi bukunya untuk siswa.",
           "The **Introduce to Japanese** curriculum runs for 65 days or 13 weeks, with 36 character lessons, 228 kanji, and four checkpoints. After that come the grammar books for N4, N3, N2, and N1. The overview is open to everyone, the book contents are for students.",
           "**Introduce to Japanese**のカリキュラムは65日、13週間です。文字のレッスンが36回、漢字が228字、確認テストが四回あります。そのあとはN4、N3、N2、N1の文法の本に進みます。説明は誰でも読めますが、本の中身は学生向けです。"),
        "kurikulum, silabus, buku, materi apa, berapa lama, berapa hari, berapa bulan, curriculum, syllabus, book, books, textbook, how long, カリキュラム, 教科書, どのくらい, 何日",
        ("curriculum",), ("start", "grammar", "programs")),
    "my_learning": Topic(
        _t("Bagaimana melihat kemajuan belajar?", "How do I see my progress?", "学習の記録はどこで見られますか？"),
        _t("Lewat **My Learning** di bagian atas halaman, setelah kamu masuk. Di sana ada pelajaran terakhir, kartu dan soal yang perlu diulang, kemajuan enam kelas, buku catatan, dan absensi.",
           "In **My Learning** at the top of the page, once you're signed in. It shows your last lesson, cards and questions to review, progress in the six classes, your notebook, and attendance.",
           "ログインすると、ページ上部の**My Learning**で見られます。前回のレッスン、復習するカードと問題、六つのクラスの進み具合、ノート、出席の記録があります。"),
        "my learning, kemajuan, progres, progress, absensi, catatan saya, rapor, riwayat belajar, 進み, 記録, 出席, 成績",
        ("login",), ("classroom", "flashcard", "certificate")),
    # Ujian
    "exam": Topic(
        _t("Apa isi simulasi ujiannya?", "What is in the exam simulation?", "模擬試験の内容は？"),
        _t("Di **Smart Exam Room** ada persiapan per kategori, simulasi JLPT N5 sampai N1 dan simulasi JFT yang berwaktu, serta kuis. Setelah selesai, kamu melihat hasil dan pembahasannya. Halamannya bisa dilihat tanpa akun, tetapi memulai ujian perlu masuk. Ini latihan, bukan ujian resmi.",
           "The **Smart Exam Room** has preparation by category, timed simulations of the JLPT from N5 to N1 and of the JFT, and quizzes. When you finish, you see your result and the review. Anyone can view the page, but you need to sign in to start an exam. This is practice, not an official exam.",
           "**Smart Exam Room**には、分野別の試験対策、時間を計るJLPT（N5からN1）とJFTの模擬試験、クイズがあります。終わると、結果と解説が見られます。ページは誰でも見られますが、試験を始めるにはログインが必要です。これは練習で、公式の試験ではありません。"),
        "simulasi, simulasi ujian, ujian, tryout, try out, latihan soal, soal, kuis, tes, mock exam, exam, simulation, quiz, test, practice questions, 模擬試験, 試験, 問題, クイズ, テスト",
        ("exam",), ("jlpt", "jft", "exam_tips")),
    "jlpt": Topic(
        _t("Bagaimana persiapan ujian JLPT di sini?", "How can I prepare for the JLPT here?", "JLPTの試験対策はできますか？"),
        _t(f"Pilih program **{JLPT['id']}**. Isinya persiapan N5 sampai N1 untuk kanji, kosakata, tata bahasa, membaca, dan mendengar, lalu simulasi berwaktu dengan pembahasannya.",
           f"Choose the program **{JLPT['en']}**. It covers N5 to N1 preparation in kanji, vocabulary, grammar, reading, and listening, then timed simulations with reviews.",
           f"**{JLPT['ja']}**をお選びください。N5からN1まで、漢字、語彙、文法、読解、聴解を準備し、時間を計る模擬試験と解説で確認できます。"),
        "jlpt, noken, nouryoku, persiapan jlpt, n5, n4, n3, n2, n1, 日本語能力試験, 能力試験",
        ("jlpt", "exam"), ("jlpt_levels", "exam_tips", "exam")),
    "jft": Topic(
        _t("Apa itu ujian JFT?", "What is the JFT?", "JFTとは何ですか？"),
        _t(f"JFT-Basic adalah tes bahasa Jepang dasar lewat komputer, terutama untuk orang yang akan bekerja dan tinggal di Jepang. Program **{JFT['id']}** membantumu berlatih empat bagiannya: huruf dan kosakata, percakapan dan ungkapan, mendengar, dan membaca.",
           f"JFT-Basic is a computer-based test of basic Japanese, mainly for people who plan to work and live in Japan. The program **{JFT['en']}** helps you practise its four sections: script and vocabulary, conversation and expression, listening, and reading.",
           f"JFT-Basicは、主に日本で働き、暮らす予定の方のための、コンピューターで受ける基礎日本語のテストです。**{JFT['ja']}**では、文字と語彙、会話と表現、聴解、読解の四つのセクションを練習できます。"),
        "jft, jft basic, tokutei ginou, tokutei, ssw, kerja di jepang, bekerja di jepang, visa, work in japan, 国際交流基金, 特定技能, 日本 働",
        ("jft", "exam"), ("jlpt_or_jft", "exam", "programs")),
    "jlpt_or_jft": Topic(
        _t("Apa bedanya JLPT dan JFT?", "How do the JLPT and JFT differ?", "JLPTとJFTの違いは？"),
        _t("**JLPT** punya lima level, N5 sampai N1, dan sering dipakai untuk studi dan pekerjaan. **JFT-Basic** satu tes untuk tingkat dasar, dikerjakan di komputer, dan banyak dipakai untuk visa Tokutei Ginou. Pilih menurut syarat dari sekolah, perusahaan, atau visamu, dan periksa syarat terbarunya di situs resmi.",
           "The **JLPT** has five levels, N5 to N1, and is often used for study and work. **JFT-Basic** is a single test at a basic level, taken on a computer, and widely used for the Specified Skilled Worker visa. Choose by what your school, company, or visa asks for, and check the latest rules on the official site.",
           "**JLPT**はN5からN1までの五つのレベルがあり、進学や就職によく使われます。**JFT-Basic**は基礎レベルを測る一つのテストで、コンピューターで受け、特定技能ビザによく使われます。学校、会社、ビザの条件に合わせて選び、最新の条件は公式サイトで確認してください。"),
        "jlpt jft, beda jlpt jft, jlpt atau jft, difference jlpt jft, jlpt or jft",
        ("jlpt", "jft"), ("jlpt", "jft", "exam")),
    "jlpt_levels": Topic(
        _t("Apa beda N5 sampai N1?", "What do N5 to N1 mean?", "N5からN1の違いは？"),
        _t("JLPT punya lima level. **N5** paling dasar dan **N1** paling sulit. N5 dan N4 untuk bahasa Jepang dasar, N3 menjembatani, N2 dan N1 untuk bahasa Jepang yang dipakai lebih luas, seperti berita dan pekerjaan. Kalau belum tahu levelmu, coba contoh pelajaran N5 dulu, lalu naik bila terasa mudah.",
           "The JLPT has five levels. **N5** is the most basic and **N1** the hardest. N5 and N4 cover basic Japanese, N3 is the bridge, and N2 and N1 cover Japanese in wider use, such as news and work. If you don't know your level, try the N5 sample lessons first and move up if they feel easy.",
           "JLPTには五つのレベルがあり、**N5**が一番やさしく、**N1**が一番難しいです。N5とN4は基礎、N3は橋渡し、N2とN1はニュースや仕事など、幅広い場面の日本語です。自分のレベルが分からないときは、N5の見本レッスンから始めて、やさしければ上のレベルに進んでください。"),
        "level jlpt, beda level, n5 n1, n5 sampai n1, n5 n4, level saya, levelku, level apa, jlpt levels, what level, my level, difference level, レベル, N5 N1",
        ("jlpt",), ("jlpt", "start", "exam_tips")),
    "exam_tips": Topic(
        _t("Ada tips menghadapi ujian?", "Any tips for the exam?", "試験のコツはありますか？"),
        _t("Tiga hal yang paling membantu:\n\n**Latih dengan waktu**, supaya terbiasa membagi waktu di setiap bagian.\n**Pelajari soal yang salah**, bukan hanya menghitung nilainya.\n**Ulangi sedikit setiap hari**, terutama kanji dan kosakata.\n\nSmart Exam Room punya simulasi berwaktu dan pembahasan untuk itu.",
           "Three things help most:\n\n**Practise with a timer**, so you get used to pacing each section.\n**Study the questions you got wrong**, not only the score.\n**Review a little every day**, especially kanji and vocabulary.\n\nThe Smart Exam Room has timed simulations and reviews for this.",
           "大切なことは三つです。\n\n**時間を計って練習する**：時間配分に慣れます。\n**間違えた問題を学び直す**：点数だけで終わらせません。\n**毎日少しずつ復習する**：特に漢字と語彙です。\n\nSmart Exam Roomの模擬試験と解説を使ってください。"),
        "tips, trik, kiat, strategi, cara lulus, supaya lulus, agar lulus, tricks, strategy, how to pass, pass exam, コツ, 合格 する, 受かる",
        ("exam",), ("exam", "flashcard", "jlpt_levels")),
    # Dasar bahasa Jepang
    "phrases": Topic(
        _t("Ajari saya satu sapaan Jepang", "Teach me a Japanese greeting", "あいさつをひとつ教えてください"),
        _t("Ini sapaan yang paling sering dipakai:\n\n**おはようございます** (ohayō gozaimasu): selamat pagi.\n**こんにちは** (konnichiwa): halo, selamat siang.\n**こんばんは** (konbanwa): selamat malam, saat bertemu.\n**ありがとうございます** (arigatō gozaimasu): terima kasih.\n**すみません** (sumimasen): permisi, maaf.",
           "These are the greetings you'll use most:\n\n**おはようございます** (ohayō gozaimasu): good morning.\n**こんにちは** (konnichiwa): hello, good afternoon.\n**こんばんは** (konbanwa): good evening, when you meet.\n**ありがとうございます** (arigatō gozaimasu): thank you.\n**すみません** (sumimasen): excuse me, sorry.",
           "よく使うあいさつです。\n\n**おはようございます**：朝。\n**こんにちは**：昼。\n**こんばんは**：夜、人に会ったとき。\n**ありがとうございます**：お礼。\n**すみません**：呼びかけるとき、軽く謝るとき。"),
        "sapaan, salam jepang, menyapa, ucapan jepang, terima kasih bahasa jepang, selamat pagi bahasa jepang, halo bahasa jepang, greeting, greetings, say hello japanese, thank you in japanese, say thank you, あいさつ, 挨拶",
        ("choukai",), ("introduce", "polite", "listening")),
    "introduce": Topic(
        _t("Bagaimana memperkenalkan diri dalam bahasa Jepang?", "How do I introduce myself in Japanese?", "日本語で自己紹介をするには？"),
        _t("Cukup empat kalimat:\n\n**はじめまして。** (Hajimemashite.) Salam kenal.\n**わたしは [nama] です。** (Watashi wa ... desu.) Saya [nama].\n**インドネシアから来ました。** (Indoneshia kara kimashita.) Saya dari Indonesia.\n**どうぞよろしくお願いします。** (Dōzo yoroshiku onegai shimasu.) Mohon bantuannya.",
           "Four sentences are enough:\n\n**はじめまして。** (Hajimemashite.) Nice to meet you.\n**わたしは [name] です。** (Watashi wa ... desu.) I'm [name].\n**インドネシアから来ました。** (Indoneshia kara kimashita.) I'm from Indonesia. Change the country to yours.\n**どうぞよろしくお願いします。** (Dōzo yoroshiku onegai shimasu.) A polite closing when meeting someone.",
           "四つの文で十分です。\n\n**はじめまして。**\n**わたしは［名前］です。**\n**インドネシアから来ました。**（自分の国に変えてください）\n**どうぞよろしくお願いします。**"),
        "perkenalan, memperkenalkan diri, perkenalkan diri, jikoshoukai, nama saya bahasa jepang, introduce myself, self introduction, my name is japanese, 自己紹介",
        ("intro",), ("phrases", "polite", "listening")),
    "scripts": Topic(
        _t("Apa beda hiragana, katakana, dan kanji?", "What are hiragana, katakana, and kanji?", "ひらがな、カタカナ、漢字の違いは？"),
        _t("Bahasa Jepang memakai tiga jenis huruf sekaligus:\n\n**Hiragana** (あ) untuk kata asli Jepang, partikel, dan akhiran.\n**Katakana** (ア) untuk kata serapan dan nama asing, misalnya コーヒー (kopi).\n**Kanji** (木) untuk makna, misalnya 木 berarti pohon.\n\nPelajari hiragana dulu, lalu katakana, lalu kanji sedikit demi sedikit.",
           "Japanese uses three scripts together:\n\n**Hiragana** (あ) for native Japanese words, particles, and endings.\n**Katakana** (ア) for loanwords and foreign names, such as コーヒー (coffee).\n**Kanji** (木) for meaning, for example 木 means tree.\n\nLearn hiragana first, then katakana, then kanji little by little.",
           "日本語では三種類の文字を一緒に使います。\n\n**ひらがな**（あ）：もとからある日本語の言葉、助詞、語尾。\n**カタカナ**（ア）：コーヒーのような外来語、外国の名前。\n**漢字**（木）：意味を表します。\n\nひらがな、カタカナ、漢字の順に、少しずつ覚えましょう。"),
        "hiragana, katakana, huruf jepang, huruf, hiragana katakana kanji, beda hiragana katakana, aksara, alphabet, japanese letters, japanese characters, scripts, writing system, ひらがな, カタカナ, 文字",
        ("intro", "kanji"), ("start", "kanji", "romaji")),
    "romaji": Topic(
        _t("Bolehkah belajar dengan romaji saja?", "Can I learn with romaji only?", "ローマ字だけで勉強できますか？"),
        _t("Romaji membantu di hari-hari pertama, tetapi jangan terlalu lama. Tulisan di Jepang dan soal ujian memakai hiragana, katakana, dan kanji. Setelah hafal hiragana, bacaanmu akan jauh lebih lancar.",
           "Romaji helps in the first days, but don't rely on it for long. Signs in Japan and exam questions use hiragana, katakana, and kanji. Once you know hiragana, reading becomes much easier.",
           "最初の数日はローマ字も役に立ちますが、長く頼らないようにしましょう。日本の文章や試験は、ひらがな、カタカナ、漢字で書かれています。ひらがなを覚えると、ずっと読みやすくなります。"),
        "romaji, huruf latin, ローマ字",
        ("intro",), ("scripts", "start")),
    "wa_ga": Topic(
        _t("Apa bedanya は dan が?", "What is the difference between は and が?", "「は」と「が」は何が違いますか？"),
        _t("**は** menandai topik yang sedang dibicarakan. **が** menandai subjek, sering untuk hal yang baru disebut atau yang kamu lihat saat itu.\n\n**わたしは学生です。** (Watashi wa gakusei desu.) Saya pelajar.\n**雨が降っています。** (Ame ga futte imasu.) Hujan sedang turun.",
           "**は** marks the topic you're talking about. **が** marks the subject, often something newly mentioned or something you notice at that moment.\n\n**わたしは学生です。** (Watashi wa gakusei desu.) I'm a student.\n**雨が降っています。** (Ame ga futte imasu.) It's raining.",
           "**は**は話題を示します。**が**は主語を示し、はじめて出てくるものや、いま見えているものによく使います。\n\n**わたしは学生です。**\n**雨が降っています。**"),
        "beda は が, bedanya は が, perbedaan は が, difference は が, differ は が, 違い は が, 違います 「は」 「が」, wa ga, beda wa ga, difference wa ga, partikel wa, partikel ga, partikel, particle, 助詞",
        ("grammar",), ("ni_de", "te_iru", "grammar")),
    "ni_de": Topic(
        _t("Apa bedanya に dan で untuk tempat?", "How do に and で differ for places?", "場所の「に」と「で」の違いは？"),
        _t("**に** untuk tempat sesuatu berada atau tempat tujuan. **で** untuk tempat terjadinya kegiatan.\n\n**図書館にいます。** (Toshokan ni imasu.) Saya ada di perpustakaan.\n**図書館で勉強します。** (Toshokan de benkyō shimasu.) Saya belajar di perpustakaan.",
           "**に** marks where something is or where you're going. **で** marks where an action takes place.\n\n**図書館にいます。** (Toshokan ni imasu.) I'm at the library.\n**図書館で勉強します。** (Toshokan de benkyō shimasu.) I study at the library.",
           "**に**は、いる場所、ある場所、行き先を示します。**で**は、動作をする場所を示します。\n\n**図書館にいます。**\n**図書館で勉強します。**"),
        "beda に で, bedanya に で, perbedaan に で, difference に で, differ に で, 違い 「に」 「で」, partikel ni, partikel de, beda ni de, difference ni de",
        ("grammar",), ("wa_ga", "word_order", "grammar")),
    "te_iru": Topic(
        _t("Kapan memakai 〜ています?", "When do I use 〜ています?", "「〜ています」はいつ使いますか？"),
        _t("Pakai **〜ています** untuk kegiatan yang sedang berlangsung, juga untuk keadaan atau kebiasaan. Bentuknya: kata kerja bentuk て ditambah います.\n\n**今、ご飯を食べています。** (Ima, gohan o tabete imasu.) Sekarang saya sedang makan.\n**東京に住んでいます。** (Tōkyō ni sunde imasu.) Saya tinggal di Tokyo.",
           "Use **〜ています** for something happening right now, and also for states and habits. The form is the verb in て form plus います.\n\n**今、ご飯を食べています。** (Ima, gohan o tabete imasu.) I'm eating right now.\n**東京に住んでいます。** (Tōkyō ni sunde imasu.) I live in Tokyo.",
           "**〜ています**は、いま続いている動作に使います。状態や習慣にも使います。動詞のて形に「います」をつけます。\n\n**今、ご飯を食べています。**\n**東京に住んでいます。**"),
        "ています, ている, te imasu, teimasu, te iru, teiru, bentuk te",
        ("grammar",), ("polite", "wa_ga", "grammar")),
    "polite": Topic(
        _t("Kapan memakai です dan ます?", "When do I use です and ます?", "「です・ます」はいつ使いますか？"),
        _t("Pakai **です** dan **ます** kepada orang yang belum akrab, guru, atasan, dan pelanggan. Kepada teman dekat dan keluarga biasanya dipakai bentuk biasa.\n\nSopan: **食べます** (tabemasu). Biasa: **食べる** (taberu). Keduanya berarti makan.\n\nUntuk pemula, bentuk sopan adalah pilihan yang aman.",
           "Use **です** and **ます** with people you don't know well, teachers, your boss, and customers. With close friends and family, people usually use the plain form.\n\nPolite: **食べます** (tabemasu). Plain: **食べる** (taberu). Both mean to eat.\n\nFor beginners, the polite form is the safe choice.",
           "**です・ます**は、あまり親しくない人、先生、上司、お客さんに使います。親しい友達や家族には、ふつう普通形を使います。\n\n丁寧形：**食べます**。普通形：**食べる**。\n\n初心者のうちは、丁寧形を使うと安心です。"),
        "desu masu, ですとます, ですます, です・ます, 「です」 「ます」, sopan, bahasa sopan, bentuk sopan, keigo, polite, politeness, formal, menyapa guru, greet teacher, 敬語, 丁寧, 先生 あいさつ",
        ("grammar",), ("phrases", "te_iru", "introduce")),
    "word_order": Topic(
        _t("Bagaimana susunan kalimat bahasa Jepang?", "What is Japanese word order?", "日本語の語順は？"),
        _t("Kata kerja selalu di akhir kalimat, dan partikel menunjukkan peran setiap kata.\n\n**わたしは　りんごを　食べます。** (Watashi wa ringo o tabemasu.)\nSaya + apel + makan, artinya saya makan apel.",
           "The verb comes at the end, and particles show the role of each word.\n\n**わたしは　りんごを　食べます。** (Watashi wa ringo o tabemasu.)\nI + apple + eat, meaning I eat an apple.",
           "動詞は文の最後に置き、助詞がそれぞれの言葉の役割を示します。\n\n**わたしは　りんごを　食べます。**"),
        "susunan kalimat, urutan kalimat, struktur kalimat, word order, sentence structure, sentence order, 語順",
        ("grammar",), ("wa_ga", "ni_de", "grammar")),
    "numbers": Topic(
        _t("Bagaimana menghitung 1 sampai 10?", "How do I count from 1 to 10?", "1から10までの数え方は？"),
        _t("一 (ichi), 二 (ni), 三 (san), 四 (yon atau shi), 五 (go), 六 (roku), 七 (nana atau shichi), 八 (hachi), 九 (kyū atau ku), 十 (jū).\n\nUntuk 11 dan seterusnya tinggal digabung: 十一 (jū-ichi) berarti 11, dan 二十 (ni-jū) berarti 20.",
           "一 (ichi), 二 (ni), 三 (san), 四 (yon or shi), 五 (go), 六 (roku), 七 (nana or shichi), 八 (hachi), 九 (kyū or ku), 十 (jū).\n\nAfter that you combine them: 十一 (jū-ichi) is 11, and 二十 (ni-jū) is 20.",
           "一（いち）、二（に）、三（さん）、四（よん・し）、五（ご）、六（ろく）、七（なな・しち）、八（はち）、九（きゅう・く）、十（じゅう）。\n\nそのあとは組み合わせます。11は十一（じゅういち）、20は二十（にじゅう）です。"),
        "angka jepang, berhitung, menghitung, angka bahasa jepang, count, counting, japanese numbers, numbers, 数字, 数え",
        ("intro",), ("phrases", "scripts", "kanji")),
    "meaning": Topic(
        _t("Bisakah Sensei menerjemahkan kata?", "Can you translate a word?", "言葉の意味を教えてもらえますか？"),
        _t("Di chat tanpa akun saya belum bisa menerjemahkan kata atau kalimat satu per satu. Arti, bacaan, dan contoh kata ada di **Kanji & Vocabulary Master Class**. Setelah masuk ke akunmu, kamu juga bisa bertanya bebas di chat ini.",
           "Without an account I can't translate single words or sentences in this chat. Meanings, readings, and examples are in **Kanji & Vocabulary Master Class**. Once you're signed in, you can also ask freely in this chat.",
           "アカウントなしのチャットでは、言葉や文を一つずつ訳すことはできません。意味、読み方、例は**Kanji & Vocabulary Master Class**にあります。ログインすると、このチャットで自由に質問できます。"),
        "apa arti, artinya apa, apa artinya, arti kata, arti dari, apa bahasa jepangnya, bahasa jepangnya apa, terjemahkan, menerjemahkan, translate, translation, what does mean, meaning of, how do you say, 意味, 翻訳, 訳して",
        ("vocabulary", "kanji", "login"), ("phrases", "vocabulary", "scripts")),
}

UNKNOWN = _t(
    "Maaf, saya belum punya jawaban untuk pertanyaan itu. Tanpa akun, saya hanya bisa menjawab pertanyaan yang sudah disiapkan. Coba pilih salah satu di bawah ini, atau masuk ke akunmu untuk bertanya bebas.",
    "Sorry, I don't have an answer to that yet. Without an account, I can only answer prepared questions. Try one of the questions below, or sign in to ask freely.",
    "すみません、その質問の答えはまだ用意していません。アカウントなしの場合は、用意した質問だけにお答えしています。下の質問から選ぶか、ログインして自由に質問してください。")
UNKNOWN_LINKS = ("login",)
UNKNOWN_NEXT = ("start", "programs", "exam", "wa_ga")

FREE = _t("Program MANABI berbayar. Harganya segera diumumkan.", "MANABI programs are paid. Prices will be announced soon.", "MANABIのプログラムは有料です。料金は近日公開します。")
PRICED = _t("Harga program yang tidak disebut di sini segera diumumkan. Pembayaran di situs belum tersedia.",
            "Prices for programs not listed here will be announced soon. Paying on the site isn't available yet.",
            "ここにないプログラムの料金は近日公開します。サイトでのお支払いはまだできません。")

PROGRAM_NAME = {"jlpt": JLPT, "jft": JFT, **{slug: _t(name, name, name) for slug, name in (
    ("daily", "Japanese for Daily Life"), ("business", "Business Japanese"), ("kanji", "Kanji & Vocabulary Master Class"))}}
DAYS = _t("{n} hari", "{n} days", "{n}日間")


# Bahasa di berkas ini. Pertanyaan selalu dicocokkan juga dengan ketiganya, bahasa apa pun yang dipilih.
BASE = ("id", "en", "ja")
MORE = ("zh", "ko", "vi", "th", "tl", "my", "km", "ne", "es")
LANGS = (*BASE, *MORE)
STARTERS = ("start", "signup", "price", "exam")
INTRO: dict[str, str] = {}
_MATCH: dict[str, dict[str, str]] = {}

_DATA = Path(__file__).resolve().parent.parent / "data" / "guide"


def _load(lang: str) -> None:
    """Mengisi satu bahasa dari berkasnya: `# kunci`, baris pertanyaan, `= kata pencocok`, lalu jawabannya."""
    head = {"_intro": INTRO, "_unknown": UNKNOWN, "_free": FREE, "_priced": PRICED, "_days": DAYS}
    for label in PROGRAM_NAME.values():
        label[lang] = label["en"]
    _MATCH[lang] = {}
    for block in re.split(r"^# ", (_DATA / f"{lang}.txt").read_text("utf-8"), flags=re.M)[1:]:
        key, body = block.split("\n", 1)
        if key in head:
            head[key][lang] = body.strip()
            continue
        ask, match, reply = body.split("\n", 2)
        if not match.startswith("= "):
            raise ValueError(f"guide/{lang}.txt: baris '= ' tidak ada di {key}")
        t = TOPICS[key]
        t.ask[lang] = ask.strip()
        t.reply[lang] = reply.strip().replace("{JLPT}", JLPT[lang]).replace("{JFT}", JFT[lang])
        _MATCH[lang][key] = match[2:]


for _lang in MORE:
    _load(_lang)

# Hanya dipakai bila tidak ada pertanyaan lain di kalimatnya
_WEAK = ("hello", "thanks", "about")
# Menang atas nama program di kalimat yang sama: "berapa harga kursus JLPT N3" adalah pertanyaan harga
_STRONG = ("price", "certificate", "contact", "trial", "password", "meaning")

_SCRIPTS = (("th", r"[\u0e00-\u0e7f]"), ("km", r"[\u1780-\u17ff]"), ("my", r"[\u1000-\u109f]"), ("ko", r"[\uac00-\ud7af]"),
            ("ne", r"[\u0900-\u097f]"), ("vi", r"[\u1ea0-\u1ef9đơư]"))


def _norm(text: str, fold: bool = True) -> str:
    """Huruf kecil. fold = tanpa diakritik latin (đăng ký = dang ky), tanda suara Jepang (が) tidak ikut hilang."""
    text = re.sub(r"[\u200b-\u200d]", "", unicodedata.normalize("NFKC", text).casefold())
    if fold:
        text = re.sub(r"[\u0300-\u036f]", "", unicodedata.normalize("NFD", text)).replace("đ", "d")
    return unicodedata.normalize("NFC", text)


def _latin(part: str) -> bool:
    return re.fullmatch(r"[a-z0-9à-ɏḁ-ỹ]+", part) is not None


def _words(text: str) -> list[str]:
    return re.findall(r"[a-z0-9à-ɏḁ-ỹ]+", text)


def _same(key: str, word: str) -> bool:
    if key == word:
        return True
    # Akhiran Indonesia (biayanya, daftarkan) dan salah ketik kecil. Kata pendek harus persis.
    if len(key) >= 4 and word.startswith(key) and word[len(key):] in ("nya", "kan", "an", "ku", "mu", "s"):
        return True
    return len(key) >= 6 and key[0] == word[0] and abs(len(key) - len(word)) <= 1 and SequenceMatcher(None, key, word).ratio() >= 0.85


@cache
def _exact() -> dict[str, tuple[str, str]]:
    return {_plain(t.ask[lang]): (k, lang) for lang in reversed(LANGS) for k, t in TOPICS.items()}


@cache
def _phrases(lang: str, fold: bool) -> list[tuple[str, tuple[str, ...]]]:
    """Kata pencocok satu bahasa. "base" = Indonesia, Inggris, dan Jepang."""
    match = {k: t.match for k, t in TOPICS.items()} if lang == "base" else _MATCH[lang]
    return [(k, tuple(_norm(p, fold).split())) for k, m in match.items() for p in m.split(",") if p.strip()]


def _plain(text: str) -> str:
    return "".join(c for c in _norm(text) if unicodedata.category(c)[0] not in "PSZC")


def _best(question: str, *langs: str) -> str | None:
    """Topik dengan frasa terpanjang. Seri: "exam" kalah karena katanya umum, lalu frasa yang hurufnya lebih banyak."""
    score: dict[str, tuple[int, bool, int, int]] = {}
    for lang in langs:
        # Di bahasa Vietnam tanda membedakan arti (giá = harga, gia = rumah), jadi dipakai bila penanya menulisnya
        fold = not (lang == "vi" and re.search(r"[à-ɏḁ-ỹ]", question.casefold()))
        text = _norm(question, fold)
        words = _words(text)
        for topic, parts in _phrases(lang, fold):
            if all(any(_same(p, w) for w in words) if _latin(p) else p in text for p in parts):
                size = len(parts) + (topic in _STRONG)
                old = score.get(topic, (0, False, 0, 0))
                score[topic] = (max(old[0], size), topic != "exam", max(old[2], sum(map(len, parts))), old[3] + 1)
    real = {k: v for k, v in score.items() if k not in _WEAK} or score
    return max(real, key=real.__getitem__) if real else None


def find(question: str, lang: str = "id") -> tuple[str | None, str]:
    """Topik yang paling cocok (None bila tidak ada) dan bahasa jawabannya.

    Bahasa yang terbaca dari tulisannya mengalahkan pilihan, supaya pertanyaan Khmer tidak dijawab Indonesia.
    """
    if hit := _exact().get(_plain(question)):
        # Pertanyaan yang sama di beberapa bahasa mengikuti pilihan
        return (hit[0], lang) if _plain(TOPICS[hit[0]].ask[lang]) == _plain(question) else hit
    low = question.casefold()
    lang = next((code for code, script in _SCRIPTS if re.search(script, low)), lang)
    if key := _best(question, "base", *([lang] if lang in MORE else [])):
        return key, lang
    # Tulisannya tidak menunjukkan bahasanya (Spanyol, Filipino, Mandarin): coba bahasa lain, lalu jawab dalam bahasa itu
    for other in MORE:
        if other != lang and (key := _best(question, other)):
            return key, other
    return None, lang


def suggestions(keys: tuple[str, ...], lang: str) -> list[str]:
    return [TOPICS[k].ask[lang] for k in keys]
