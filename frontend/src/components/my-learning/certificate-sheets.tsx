"use client";

/**
 * Sertifikat kelulusan, satu bentuk untuk semua program (docs/136): 修了証書, 教育課程修了証明書, 成績・日本語能力証明書. Susunannya mengikuti contoh
 * format MEXT. Isinya disalin server saat terbit. Yang tidak dimiliki MANABI (alamat, nama perwakilan, kewarganegaraan) tidak ditulis.
 */
import type { ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { INTL_LOCALE, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { formatDay, gradeOf, REQUIREMENTS, SUBJECT_JA, type Certificate, type RequirementKey } from "@/lib/my-learning";
import { kanjiDigits, kanjiNumber, Qr, Seal, Sheet } from "./paper";
import { PAPER_TEXT } from "./paper-text";
import { programLabel } from "./report-sheets";
import "./paper.css";

/** Nama program di dokumen berbahasa Jepang. */
const COURSE_JA: Record<string, string> = { jlpt: "JLPT試験対策課程", jft: "JFT試験対策課程", daily: "日常日本語課程", business: "ビジネス日本語課程", kanji: "漢字課程" };
/** Perkiraan 日本語教育の参照枠, hanya untuk membaca dan mendengar karena hanya itu yang diujikan. */
const ABILITY: Record<string, string> = { N5: "A1", N4: "A2", N3: "A2", N2: "B1", N1: "B2" };
const ABILITY_LEVELS = ["A1", "A2", "B1", "B2"];
const SKILLS_JA = ["聞くこと", "読むこと", "話すこと（やりとり）", "話すこと（発表）", "書くこと"];
const NEEDS_JA: Record<RequirementKey, string> = {
  material: "所定の教材をすべて学習すること",
  attendance: "学習計画日の8割以上に出席すること",
  grades: "全科目でB以上の成績を修めること",
  tasks: "課題の9割以上を提出すること",
  exam: "修了試験で7割以上を得点すること",
};

const TEXT = {
  id: {
    names: ["Sertifikat Kelulusan", "Surat Keterangan Lulus Program", "Surat Keterangan Nilai dan Kemampuan Bahasa Jepang", "Surat Keterangan Nilai"],
    first: "Dengan ini diterangkan bahwa {name} telah mempelajari seluruh materi {program} dan lulus ujian akhir. {date}.",
    number: "Nomor {n}.",
    by: "Diterbitkan MANABI, bukan sertifikat resmi JLPT atau JFT.",
    scan: "Pindai untuk memeriksa keasliannya",
    f: { name: "Nama", studentId: "Nomor siswa", birth: "Tanggal lahir", program: "Program", period: "Masa belajar", lessons: "Pelajaran", attendance: "Tingkat kehadiran", publisher: "Penerbit" },
    say: "Orang tersebut di atas telah menyelesaikan program belajar di bawah ini.",
    end: "Keterangan di atas benar.",
    period: "{a} sampai {b}",
    lessons: "{n} pertemuan, {h} jam belajar",
    attended: "Hadir {a} dari {b} hari yang dijadwalkan",
    needsTitle: "Syarat lulus",
    needs: { material: "Seluruh materi program sudah dipelajari", attendance: "Hadir minimal 80% dari hari yang dijadwalkan", grades: "Nilai semua mata pelajaran minimal B", tasks: "Tugas selesai minimal 90%", exam: "Nilai ujian akhir minimal 70%" },
    lowest: "Terendah {g}",
    met: "Terpenuhi",
    result: "Hasil belajar",
    columns: ["Mata pelajaran", "Pertemuan", "Nilai", "Predikat"],
    exam: "Ujian akhir",
    questions: "{n} soal",
    scale: "S 90 sampai 100, A 80 sampai 89, B 70 sampai 79, C 60 sampai 69, D di bawah 60",
    totals: "Jumlah selama program",
    counts: ["Hadir", "Tugas", "Kuis dan latihan", "Ujian simulasi"],
    units: ["hari", "dari {n}", "kali", "kali"],
    notes: ["{h} jam belajar", "Selesai {p}%", "Benar {p}%", "Ujian akhir {p}%"],
    ability: "Kemampuan bahasa Jepang",
    skills: ["Mendengar", "Membaca", "Bercakap-cakap", "Berbicara di depan orang", "Menulis"],
    untaught: "Tidak dinilai di program ini",
    estimate: "Kemampuan bahasa adalah perkiraan MANABI.",
    reached: "Tercapai",
  },
  en: {
    names: ["Certificate of Completion", "Program Completion Letter", "Results and Japanese Ability Letter", "Results Letter"],
    first: "This certifies that {name} has studied all the material of {program} and passed the final exam. {date}.",
    number: "Number {n}.",
    by: "Issued by MANABI, not an official JLPT or JFT certificate.",
    scan: "Scan to check that this is genuine",
    f: { name: "Name", studentId: "Student number", birth: "Date of birth", program: "Program", period: "Period of study", lessons: "Lessons", attendance: "Attendance rate", publisher: "Issued by" },
    say: "The person named above has completed the program below.",
    end: "The statement above is true.",
    period: "{a} to {b}",
    lessons: "{n} lessons, {h} hours of study",
    attended: "Present on {a} of {b} scheduled days",
    needsTitle: "Completion requirements",
    needs: { material: "All program material has been studied", attendance: "Present on at least 80% of scheduled days", grades: "At least B in every subject", tasks: "At least 90% of assignments finished", exam: "At least 70% in the final exam" },
    lowest: "Lowest {g}",
    met: "Met",
    result: "Results",
    columns: ["Subject", "Lessons", "Score", "Grade"],
    exam: "Final exam",
    questions: "{n} questions",
    scale: "S 90 to 100, A 80 to 89, B 70 to 79, C 60 to 69, D under 60",
    totals: "Totals during the program",
    counts: ["Attendance", "Assignments", "Quizzes, practice", "Simulations"],
    units: ["days", "of {n}", "times", "times"],
    notes: ["{h} hours of study", "{p}% finished", "{p}% correct", "Final exam {p}%"],
    ability: "Japanese ability",
    skills: ["Listening", "Reading", "Conversation", "Speaking to an audience", "Writing"],
    untaught: "Not assessed in this program",
    estimate: "Language ability is an estimate by MANABI.",
    reached: "Reached",
  },
} as const;

type Lang = keyof typeof TEXT;
type Props = { certificate: Certificate; locale: AuthLocale; sample?: boolean };

const Pair = ({ ja, text }: { ja: string; text: string }) => (
  <span className="mlp-pair">
    <b lang="ja">{ja}</b>
    <span>{text}</span>
  </span>
);
const jaDay = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${y}年${m}月${d}日`;
};
/** Bahasa kedua di dokumen. Untuk tampilan bahasa Jepang dipakai Inggris, supaya selalu ada dua bahasa. */
const second = (locale: AuthLocale): Lang => (locale === "id" ? "id" : "en");
const hours = (minutes: number) => Math.round(minutes / 60);

function useParts({ certificate: c, locale }: Props) {
  const lang = second(locale);
  const x = c.content;
  const day = (iso: string) => formatDay(iso, INTL_LOCALE[lang], { day: "numeric", month: "long", year: "numeric" });
  return { lang, x, T: TEXT[lang], day, program: programLabel(lang, x), courseJa: COURSE_JA[x.program] ?? x.program };
}

export function CertificateFront(props: Props) {
  const { certificate: c, sample } = props;
  const { lang, x, T, day, program, courseJa } = useParts(props);
  const [y, m, d] = c.issued_on.split("-").map(Number);
  const latin = courseJa.match(/^[A-Z]+/)?.[0] ?? "";
  const size = Math.min(44, Math.floor(500 / (x.name_kana.length * 1.12)));
  return (
    <Sheet shape="landscape" label={`${T.names[0]}, ${program}`} lang="ja" sample={sample}>
      <div className="mlp-cert">
        <div className="mlp-up">
          <p className="is-no">第{kanjiDigits(c.number.replace(/\D/g, ""))}号</p>
          <h1>修了証書</h1>
          <p className="is-who">
            <b style={{ fontSize: size }}>{x.name_kana}</b>
            {c.birth_date && (
              <span>
                {kanjiDigits(c.birth_date.slice(0, 4))}年{kanjiNumber(Number(c.birth_date.slice(5, 7)))}月{kanjiNumber(Number(c.birth_date.slice(8)))}日生
              </span>
            )}
          </p>
          <p className="is-body">
            右の者は<span className="is-upright">MANABI</span>所定の
            <br />
            {latin && <span className="is-upright">{latin}</span>}
            {courseJa.slice(latin.length)}
            {x.level && (
              <>
                （<span className="is-pair">{x.level}</span>）
              </>
            )}
            の
            <br />
            教材をすべて学習し修了試験に
            <br />
            合格したので　ここに修了を証する
          </p>
          <p className="is-date">
            令和{y === 2019 ? "元" : kanjiNumber(y - 2018)}年{kanjiNumber(m)}月{kanjiNumber(d)}日
          </p>
          <p className="is-by">
            <span className="is-upright">MANABI</span>
            <Seal size={96} />
          </p>
        </div>
        <div className="mlp-line" lang={lang}>
          {/* eslint-disable-next-line @next/next/no-img-element -- SVG statis */}
          <img src="/brand/manabi-primary-logo.svg" alt="MANABI" />
          <p>
            <b>{T.names[0]}</b>
            {fill(T.first, { name: x.name, program, date: day(c.issued_on) })}
          </p>
          <p>
            {fill(T.number, { n: c.number })} {T.by}
          </p>
          {!sample && <Qr code={c.qr} label={T.scan} />}
        </div>
      </div>
    </Sheet>
  );
}

/** Tabel kemampuan hanya untuk program ujian yang levelnya jelas. */
const abilityOf = (x: Certificate["content"]) => (x.program === "jft" ? "A2" : x.program === "jlpt" && x.level ? ABILITY[x.level] : null);

function Letter({ props, page, title, children }: { props: Props; page: 1 | 2; title: string; children: ReactNode }) {
  const { certificate: c, sample } = props;
  const { lang, x, T, day } = useParts(props);
  const ability = abilityOf(x);
  const name = T.names[page === 2 && !ability ? 3 : page];
  return (
    <Sheet label={name} lang={lang} sample={sample}>
      <div className="mlp-letter">
        <div className="is-top">
          {/* eslint-disable-next-line @next/next/no-img-element -- SVG statis */}
          <img src="/brand/manabi-primary-logo.svg" alt="MANABI" />
          <p>
            <span lang="ja">証明書番号</span> {c.number}-{page === 1 ? "A" : "B"}
            <br />
            <span lang="ja">発行日 {jaDay(c.issued_on)}</span>
          </p>
        </div>
        <h1 lang="ja">{title}</h1>
        <p className="is-second">{name}</p>
        {children}
        <div className="is-end">
          <p>
            <b lang="ja">以上のとおり相違ないことを証明する。</b>
            <br />
            {T.end}
            <br />
            <b lang="ja">{jaDay(c.issued_on)}</b>
            <br />
            {day(c.issued_on)}
          </p>
          <div>
            <Pair ja="発行者" text={T.f.publisher} />
            <strong>MANABI</strong>
          </div>
          <Seal size={84} />
        </div>
        <div className={sample ? "mlp-code is-plain" : "mlp-code"}>
          {!sample && <Qr code={c.qr} label={T.scan} />}
          <p>
            {!sample && (
              <>
                <b>{T.scan}</b>
                <br />
              </>
            )}
            {T.by} {page === 2 && ability && T.estimate}
          </p>
        </div>
      </div>
    </Sheet>
  );
}

function Person({ props }: { props: Props }) {
  const { x, T, day } = useParts(props);
  const birth = props.certificate.birth_date;
  return (
    <dl className="mlp-facts">
      <div>
        <dt>
          <Pair ja="氏名" text={T.f.name} />
        </dt>
        <dd>
          <b>{x.name}</b>
          <span lang="ja">{x.name_kana}</span>
        </dd>
      </div>
      <div>
        <dt>
          <Pair ja="学籍番号" text={T.f.studentId} />
        </dt>
        <dd>{x.student_id ?? "MANABI"}</dd>
      </div>
      {birth && (
        <div>
          <dt>
            <Pair ja="生年月日" text={T.f.birth} />
          </dt>
          <dd>
            <span lang="ja">{jaDay(birth)}</span>
            {day(birth)}
          </dd>
        </div>
      )}
    </dl>
  );
}

const Heading = ({ ja, text, note }: { ja: string; text: string; note?: ReactNode }) => (
  <h2 className="mlp-sb">
    <b lang="ja">{ja}</b>
    <span>{text}</span>
    {note && <i>{note}</i>}
  </h2>
);

export function CertificateLetter(props: Props) {
  const { x, T, day, program, courseJa } = useParts(props);
  const value: Record<RequirementKey, string> = {
    material: "100%",
    attendance: `${x.attendance_pct}%`,
    grades: fill(T.lowest, { g: gradeOf(x.lowest) }),
    tasks: `${Math.round((x.tasks_done * 100) / Math.max(1, x.tasks))}%`,
    exam: `${x.exam_pct}%`,
  };
  const facts: [string, string, string, string][] = [
    ["課程", T.f.program, `${courseJa}${x.level ? `（${x.level}）` : ""}`, program],
    ["在籍期間", T.f.period, `${jaDay(x.started_on)}から${jaDay(x.finished_on)}まで`, fill(T.period, { a: day(x.started_on), b: day(x.finished_on) })],
    ["授業", T.f.lessons, `${x.lessons}回、${hours(x.minutes)}時間`, fill(T.lessons, { n: x.lessons, h: hours(x.minutes) })],
  ];
  return (
    <Letter props={props} page={1} title="教育課程修了証明書">
      <Person props={props} />
      <p className="is-say">
        <b lang="ja">上記の者は、下記の教育課程を修了したことを証明する。</b>
        {T.say}
      </p>
      <p className="is-ki" lang="ja">
        記
      </p>
      <dl className="mlp-facts is-one">
        {facts.map(([ja, text, a, b]) => (
          <div key={ja}>
            <dt>
              <Pair ja={ja} text={text} />
            </dt>
            <dd>
              <b lang="ja">{a}</b>
              <span>{b}</span>
            </dd>
          </div>
        ))}
        <div>
          <dt>
            <Pair ja="出席率" text={T.f.attendance} />
          </dt>
          <dd className="is-rate">
            <b lang="ja">
              {x.scheduled}日中 {x.attended}日
            </b>
            <span>{fill(T.attended, { a: x.attended, b: x.scheduled })}</span>
            <strong>{x.attendance_pct}%</strong>
          </dd>
        </div>
      </dl>
      <Heading ja="修了要件" text={T.needsTitle} />
      <table className="mlp-needs">
        <tbody>
          {REQUIREMENTS.map((key, i) => (
            <tr key={key}>
              <td>{i + 1}</td>
              <th scope="row">
                <Pair ja={NEEDS_JA[key]} text={T.needs[key]} />
              </th>
              <td>{value[key]}</td>
              <td>
                <svg width="17" height="17" viewBox="0 0 16 16" role="img" aria-label={T.met}>
                  <path d="M2 8.5L6.2 13L14 3" fill="none" stroke="#1f5f46" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Letter>
  );
}

export function CertificateScores(props: Props) {
  const { lang, x, T } = useParts(props);
  const ability = abilityOf(x);
  const percent = (p: number | null) => (p === null ? "" : p);
  const totals = [
    [x.days, T.units[0], fill(T.notes[0], { h: hours(x.minutes) })],
    [x.tasks_done, fill(T.units[1], { n: x.tasks }), fill(T.notes[1], { p: Math.round((x.tasks_done * 100) / Math.max(1, x.tasks)) })],
    [x.quizzes, T.units[2], x.quiz_pct === null ? "" : fill(T.notes[2], { p: x.quiz_pct })],
    [x.simulations, T.units[3], fill(T.notes[3], { p: x.exam_pct })],
  ] as const;
  return (
    <Letter props={props} page={2} title={ability ? "成績・日本語能力証明書" : "成績証明書"}>
      <Person props={props} />
      <Heading ja="成績" text={T.result} note={programLabel(lang, x)} />
      <table className="mlp-scores">
        <colgroup>
          {[44, 18, 20, 18].map((w) => (
            <col key={w} style={{ width: `${w}%` }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {["科目", "授業", "得点", "評価"].map((ja, i) => (
              <th key={ja} scope="col">
                <Pair ja={ja} text={T.columns[i]} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {x.subjects.map((s) => (
            <tr key={s.category}>
              <th scope="row">
                <Pair ja={SUBJECT_JA[s.category]} text={PAPER_TEXT[lang].subject[s.category]} />
              </th>
              <td>{s.lessons}</td>
              <td>{percent(s.score)}</td>
              <td className="is-grade">{s.score !== null && gradeOf(s.score)}</td>
            </tr>
          ))}
          <tr className="is-exam">
            <th scope="row">
              <Pair ja="修了試験" text={T.exam} />
            </th>
            <td>{fill(T.questions, { n: x.exam_questions })}</td>
            <td>{x.exam_pct}</td>
            <td className="is-grade">{gradeOf(x.exam_pct)}</td>
          </tr>
        </tbody>
      </table>
      <p className="is-scale">
        <b lang="ja">評価基準</b> {T.scale}
      </p>
      <Heading ja="学習の記録" text={T.totals} />
      <ul className="mlp-totals">
        {totals.map(([n, unit, note], i) => (
          <li key={T.counts[i]}>
            <b>{T.counts[i]}</b>
            <p>
              <strong>{n}</strong> {unit}
            </p>
            <small>{note}</small>
          </li>
        ))}
      </ul>
      {ability && (
        <>
          <Heading ja="日本語能力" text={T.ability} note={<span lang="ja">「日本語教育の参照枠」による目安</span>} />
          <table className="mlp-ability">
            <colgroup>
              <col style={{ width: "52%" }} />
            </colgroup>
            <thead>
              <tr>
                <td />
                {ABILITY_LEVELS.map((l) => (
                  <th key={l} scope="col">
                    {l}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SKILLS_JA.map((ja, i) => (
                <tr key={ja}>
                  <th scope="row">
                    <Pair ja={ja} text={T.skills[i]} />
                  </th>
                  {i < 2 ? (
                    ABILITY_LEVELS.map((l) => (
                      <td key={l}>
                        {l === ability && (
                          <svg viewBox="0 0 22 22" role="img" aria-label={T.reached}>
                            <circle cx="11" cy="11" r="8" fill="none" stroke="#111" strokeWidth="2.4" />
                          </svg>
                        )}
                      </td>
                    ))
                  ) : (
                    <td colSpan={4}>
                      <span lang="ja">対象外</span> {T.untaught}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </Letter>
  );
}

export function CertificateSheets(props: Props) {
  return (
    <>
      <CertificateFront {...props} />
      <CertificateLetter {...props} />
      <CertificateScores {...props} />
    </>
  );
}

/** Contoh sertifikat program siswa. Namanya milik siswa, angkanya contoh, tanpa kode QR, dan setiap lembarnya bertanda 見本. */
export function sampleCertificate(p: { program: string; level: string | null; started_on: string; subjects: { category: Certificate["content"]["subjects"][number]["category"] }[] }, student: { name: string; student_id: string | null }, today: string): Certificate {
  const scores = [88, 82, 79, 84, 76];
  return {
    number: "MNB-S-00-00000",
    code: "",
    issued_on: today,
    birth_date: null,
    qr: "",
    content: {
      ...{ name: student.name, name_kana: "カタカナの名前", student_id: student.student_id, program: p.program, level: p.level, started_on: p.started_on, finished_on: today },
      ...{ lessons: 48, minutes: 5400, days: 96, attended: 92, scheduled: 100, attendance_pct: 92, tasks_done: 95, tasks: 100, quizzes: 60, quiz_pct: 81, simulations: 4 },
      ...{ exam_pct: 84, exam_questions: 100, exam_on: today, lowest: Math.min(...scores.slice(0, p.subjects.length)) },
      subjects: p.subjects.map((s, i) => ({ category: s.category, lessons: 10, answered: 100, score: scores[i % scores.length] })),
    },
  };
}
