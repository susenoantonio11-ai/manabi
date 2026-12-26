/** Tulisan di kertas rapor, tiga bahasa (docs/136). {x} diisi angka atau nama. */
import type { AuthLocale } from "@/lib/i18n/auth-i18n";
import type { MissKind } from "@/lib/my-learning";
import type { Category } from "@/lib/schemas";

type Pair = [title: string, note?: string];
export type PaperText = {
  title: string;
  page: string;
  period: string;
  id: Record<"name" | "studentId" | "goal" | "program" | "since" | "issued", string>;
  none: string;
  more: string;
  subject: Record<Category, string>;
  results: string;
  columns: [string, string, string, string, string, string, string];
  legend: Pair[];
  minMark: string;
  totals: string;
  sinceDay: string;
  counts: { attendance: string; tasks: string; quizzes: string; simulations: string; days: string; times: string; of: string; monthDays: string; monthOf: string; monthTimes: string; monthRate: string; noPlan: string };
  days: Pair;
  stats: { days: string; time: string; answered: string; streak: string };
  hours: string;
  comment: Pair;
  say: { up: string; days: string; streak: string; weak: string; good: string; empty: string; family: string };
  sign: [string, string, string];
  date: string;
  verify: string;
  code: string;
  official: string;
  recovered: Pair;
  noRecovered: string;
  misses: string;
  missNote: string;
  miss: Record<MissKind, [name: string, cure: string]>;
  mock: string;
  suggested: string;
  mockNote: string;
  noMock: string;
  goals: string;
  goal: { weak: string; keep: string; days: string; tasks: string; plan: string };
  history: string;
  sum: string;
  programs: string;
  programColumns: [string, string, string];
  progress: string;
  exam: string;
  estimate: string;
};

export const PAPER_TEXT: Record<AuthLocale, PaperText> = {
  id: {
    title: "Rapor Belajar",
    page: "Halaman {a} dari 2",
    period: "{a} sampai {b}",
    id: { name: "Nama", studentId: "ID Siswa", goal: "Tujuan", program: "Program", since: "Mulai belajar", issued: "Tanggal rapor" },
    none: "Belum ada",
    more: "{x} dan {n} lainnya",
    subject: { kanji: "Kanji", vocabulary: "Kosakata", grammar: "Grammar", reading: "Reading", listening: "Choukai" },
    results: "Hasil setiap pelajaran",
    columns: ["Pelajaran", "Pertemuan selesai", "Soal dijawab", "Benar bulan lalu", "Benar bulan ini", "Perubahan, garis putus 80%", "Nilai"],
    legend: [["Sangat baik, 80% ke atas"], ["Baik, 60 sampai 79%"], ["Perlu latihan, di bawah 60%"]],
    minMark: "Nilai mulai 10 jawaban",
    totals: "Jumlah sejak mulai belajar",
    sinceDay: "Sejak {x}",
    counts: { attendance: "Hadir", tasks: "Tugas", quizzes: "Kuis dan latihan", simulations: "Ujian simulasi", days: "hari", times: "kali", of: "dari {n}", monthDays: "Bulan ini {n} hari", monthOf: "Bulan ini {a} dari {b}", monthTimes: "Bulan ini {n}", monthRate: "Bulan ini {n}, benar {p}%", noPlan: "Belum ada rencana" },
    days: ["Hadir bulan ini", "Makin lama belajarnya, makin besar capnya."],
    stats: { days: "Hari belajar", time: "Waktu", answered: "Soal dijawab", streak: "Hari beruntun" },
    hours: "{h} j {m} m",
    comment: ["Catatan untuk {x} dan keluarga", "Disusun dari catatan belajar"],
    say: {
      up: "{x} naik {n} poin, paling cepat dari semua pelajaran.",
      days: "Bulan ini {name} belajar {n} hari.",
      streak: "{n} hari terakhir tidak terputus.",
      weak: "{x} masih {n}%, jadi latihannya perlu ditambah bulan depan.",
      good: "Semua pelajaran yang sudah dinilai berada di atas 80%.",
      empty: "Belum ada pelajaran bulan ini. Rapor ini terisi sendiri setelah {name} mulai belajar.",
      family: "Keluarga bisa membantu dengan memberi 10 menit yang tenang setiap hari.",
    },
    sign: ["Siswa", "Orang tua atau wali", "Pembimbing atau LPK"],
    date: "Tanggal",
    verify: "Pindai untuk memeriksa keaslian rapor ini di MANABI.",
    code: "Kode rapor",
    official: "Catatan belajar di MANABI, bukan sertifikat resmi JLPT atau JFT.",
    recovered: ["Yang sekarang sudah bisa", "Dulu salah, sekarang benar tanpa bantuan"],
    noRecovered: "Belum ada soal yang dulu salah lalu benar tanpa bantuan bulan ini.",
    misses: "Kenapa masih salah",
    missNote: "{n} soal dalam 30 hari terakhir",
    miss: {
      forgot: ["Pernah bisa, lalu lupa", "Ulangi soalnya sebelum lupa lagi."],
      blank: ["Tidak sempat dijawab", "Latih kecepatan, jawab semua soal."],
      repeat: ["Salah lebih dari sekali", "Pelajari lagi dari awal di kelasnya."],
      first: ["Baru pertama kali salah", "Baca pembahasannya, lalu coba lagi."],
    },
    mock: "Hasil simulasi",
    suggested: "Disarankan 80%",
    mockNote: "Persen jawaban benar, bukan nilai resmi.",
    noMock: "Belum ada simulasi yang selesai.",
    goals: "Tujuan bulan depan",
    goal: { weak: "{x} naik dari {a}% menjadi {b}%", keep: "Semua pelajaran tetap di atas 80%", days: "Belajar {n} hari", tasks: "Selesaikan semua tugas di Study Planner", plan: "Buat rencana belajar di Study Planner" },
    history: "Jumlah setiap bulan",
    sum: "Jumlah",
    programs: "Program yang diikuti",
    programColumns: ["Program", "Mulai", "Materi dipelajari"],
    progress: "{a} dari {b}",
    exam: "Ujian tanggal {d}, {n} hari lagi.",
    estimate: "Level adalah perkiraan.",
  },
  en: {
    title: "Study Report",
    page: "Page {a} of 2",
    period: "{a} to {b}",
    id: { name: "Name", studentId: "Student ID", goal: "Goal", program: "Program", since: "Started", issued: "Report date" },
    none: "None yet",
    more: "{x} and {n} more",
    subject: { kanji: "Kanji", vocabulary: "Vocabulary", grammar: "Grammar", reading: "Reading", listening: "Choukai" },
    results: "Results by subject",
    columns: ["Subject", "Lessons finished", "Questions answered", "Correct last month", "Correct this month", "Change, dashed line 80%", "Mark"],
    legend: [["Excellent, 80% and up"], ["Good, 60 to 79%"], ["Needs practice, under 60%"]],
    minMark: "Marks start at 10 answers",
    totals: "Totals since the first day",
    sinceDay: "Since {x}",
    counts: { attendance: "Attendance", tasks: "Assignments", quizzes: "Quizzes, practice", simulations: "Simulations", days: "days", times: "times", of: "of {n}", monthDays: "This month {n} days", monthOf: "This month {a} of {b}", monthTimes: "This month {n}", monthRate: "This month {n}, {p}% right", noPlan: "No study plan yet" },
    days: ["Attendance this month", "The longer the study day, the bigger the stamp."],
    stats: { days: "Study days", time: "Time", answered: "Answered", streak: "Day streak" },
    hours: "{h} h {m} m",
    comment: ["Note for {x} and family", "Written from study records"],
    say: {
      up: "{x} went up {n} points, the fastest of all subjects.",
      days: "{name} studied on {n} days this month.",
      streak: "The last {n} days were unbroken.",
      weak: "{x} is still at {n}%, so it needs more practice next month.",
      good: "Every graded subject is above 80%.",
      empty: "No lessons this month yet. This report fills in by itself once {name} starts studying.",
      family: "Family can help by giving 10 quiet minutes every day.",
    },
    sign: ["Student", "Parent or guardian", "Teacher or agency"],
    date: "Date",
    verify: "Scan to check on MANABI that this report is genuine.",
    code: "Report code",
    official: "A record of study at MANABI, not an official JLPT or JFT certificate.",
    recovered: ["What is possible now", "Wrong before, right now without help"],
    noRecovered: "No question has turned from wrong to right without help this month.",
    misses: "Why answers are still wrong",
    missNote: "{n} questions in the last 30 days",
    miss: {
      forgot: ["Known once, then forgotten", "Review it before it slips again."],
      blank: ["Left unanswered", "Practise speed and answer every question."],
      repeat: ["Wrong more than once", "Learn it again in its class."],
      first: ["Wrong for the first time", "Read the explanation, then retry."],
    },
    mock: "Simulation results",
    suggested: "Suggested 80%",
    mockNote: "Percent correct, not an official score.",
    noMock: "No finished simulation yet.",
    goals: "Goals for next month",
    goal: { weak: "Raise {x} from {a}% to {b}%", keep: "Keep every subject above 80%", days: "Study on {n} days", tasks: "Finish every Study Planner task", plan: "Make a study plan in Study Planner" },
    history: "Month by month",
    sum: "Total",
    programs: "Programs",
    programColumns: ["Program", "Started", "Material studied"],
    progress: "{a} of {b}",
    exam: "Exam on {d}, {n} days to go.",
    estimate: "Levels are estimates.",
  },
  ja: {
    title: "学習成績表",
    page: "{a}／2ページ",
    period: "{a}～{b}",
    id: { name: "氏名", studentId: "学生番号", goal: "目標", program: "プログラム", since: "学習開始日", issued: "発行日" },
    none: "まだありません",
    more: "{x}　ほか{n}件",
    subject: { kanji: "漢字", vocabulary: "語彙", grammar: "文法", reading: "読解", listening: "聴解" },
    results: "",
    columns: ["科目", "修了した授業", "解答数", "先月の正答率", "今月の正答率", "伸び（点線は80%）", "評価"],
    legend: [["たいへんよい（80%以上）"], ["よい（60～79%）"], ["もう少し（60%未満）"]],
    minMark: "評価は10問から",
    totals: "",
    sinceDay: "{x}から",
    counts: { attendance: "出席", tasks: "課題", quizzes: "クイズ・練習", simulations: "模擬試験", days: "日", times: "回", of: "／{n}", monthDays: "今月 {n}日", monthOf: "今月 {b}件中 {a}件", monthTimes: "今月 {n}回", monthRate: "今月 {n}回、正答率{p}%", noPlan: "学習計画はまだありません" },
    days: ["", "学習時間が長い日ほど、印が大きくなります。"],
    stats: { days: "学習日数", time: "学習時間", answered: "解答数", streak: "連続学習" },
    hours: "{h}時間{m}分",
    comment: ["", "学習記録をもとに作成"],
    say: {
      up: "{x}の正答率が{n}ポイント上がり、全科目の中で最も伸びました。",
      days: "今月は{n}日学習しました。",
      streak: "最近の{n}日間は毎日続けています。",
      weak: "{x}はまだ{n}%のため、来月は練習を増やしましょう。",
      good: "評価の出た科目はすべて80%以上です。",
      empty: "今月の学習記録はまだありません。学習を始めると、この成績表に自動で記入されます。",
      family: "",
    },
    sign: ["本人", "保護者", "指導者・送り出し機関"],
    date: "日付",
    verify: "二次元コードから、この成績表が本物であることを確認できます。",
    code: "成績表コード",
    official: "MANABIでの学習の記録であり、JLPT・JFTの公式証明書ではありません。",
    recovered: ["", "以前は間違え、今は自力で正解した問題"],
    noRecovered: "今月、自力で正解できるようになった問題はまだありません。",
    misses: "",
    missNote: "最近30日間の{n}問",
    miss: {
      forgot: ["覚えたが、忘れた", "忘れる前にもう一度復習する。"],
      blank: ["答えられなかった", "速さの練習をして、全問に答える。"],
      repeat: ["二回以上間違えた", "授業に戻って、はじめから学び直す。"],
      first: ["初めて間違えた", "解説を読んで、もう一度解く。"],
    },
    mock: "",
    suggested: "目安 80%",
    mockNote: "正答率です。公式の得点ではありません。",
    noMock: "修了した模擬試験はまだありません。",
    goals: "",
    goal: { weak: "{x}の正答率を{a}%から{b}%に上げる", keep: "全科目80%以上を保つ", days: "{n}日以上学習する", tasks: "学習計画の課題をすべて終える", plan: "学習計画を作る" },
    history: "",
    sum: "合計",
    programs: "",
    programColumns: ["プログラム", "開始日", "学習した教材"],
    progress: "{b}件中 {a}件",
    exam: "試験日は{d}、あと{n}日です。",
    estimate: "レベルは目安です。",
  },
};
