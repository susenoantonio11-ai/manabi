"use client";

/** RANCANGAN halaman Persiapan & Simulasi Ujian JFT (/course/jft). Tiga pilihan bagian atas lewat ?atas=1|2|3. */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Volume2 } from "lucide-react";
import { CURRICULUM_PATH, JFT_BOOK, JFT_PARTS } from "@/components/about/curriculum-data";
import { useWidePage } from "@/components/class/smart-room/smart-room";
import "@/components/intro/intro-explain.css";
import "@/components/grammar/grammar-explain.css";
import { ClassBackButton } from "@/components/layout/page-back";
import { COURSE_LABEL_JFT, PROGRAM_CRUMB, PROGRAMS_HREF } from "@/lib/course-labels";
import { examSetupHref } from "@/lib/exam-room";
import { JFT_BOOK_CLASS } from "@/lib/jft-book";
import { HeroBook, HeroPapers, HeroScreen } from "./heroes";
import { SAMPLES } from "./samples";
import "./jft-program.css";

const LEVELS = [
  { name: "A1", from: 145, to: 174, what: "Memperkenalkan diri dan bertanya hal sederhana, selama lawan bicara berbicara pelan.", use: "Mendaftar program Ikusei Shuro (mulai April 2027) dan sekolah bahasa Jepang" },
  { name: "A2.1", from: 175, to: 199, what: "Sudah melewati A1 dan sedang berjalan menuju A2.2.", use: "Mengajukan pindah perusahaan di program Ikusei Shuro" },
  { name: "A2.2", from: 200, to: 250, what: "Memahami ungkapan yang sering dipakai tentang keluarga, belanja, dan pekerjaan.", use: "Mendaftar visa kerja Tokutei Ginou 1" },
];
const RESULT = [75, 58, 42, 67];
const WORK: [string, string, string][] = [
  ["Perawatan lansia", "お手伝いしましょうか。", "Boleh saya bantu?"],
  ["Restoran", "ご注文はお決まりですか。", "Apakah Anda sudah siap memesan?"],
  ["Pabrik", "機械が止まりました。", "Mesinnya berhenti."],
  ["Pertanian", "この野菜はどこに置きますか。", "Sayuran ini ditaruh di mana?"],
  ["Konstruksi", "足元に気をつけてください。", "Hati-hati dengan pijakan Anda."],
  ["Penginapan", "お部屋にご案内します。", "Saya antar ke kamar Anda."],
  ["Sekolah bahasa", "質問してもいいですか。", "Bolehkah saya bertanya?"],
];

function Question({ at }: { at: number }) {
  const s = SAMPLES[at];
  const [picked, setPicked] = useState(-1);
  return (
    <div className="jp-q">
      <div className="jp-q-ask" lang="ja">
        {s.before === "audio" ? (
          <button type="button" className="jp-audio"><Volume2 aria-hidden /> <span lang="id">Dengar pengumumannya</span></button>
        ) : (
          s.before && <p className={at === 3 ? "jp-sign" : ""}>{s.before}</p>
        )}
        <p><b>{s.ask}</b></p>
      </div>
      <div className="jp-opts" role="group" aria-label="Pilihan jawaban" lang="ja" translate="no">
        {s.options.map((o, i) => (
          <button key={o} type="button" aria-pressed={picked === i} className={picked !== i ? "" : i === s.right ? "is-right" : "is-wrong"} onClick={() => setPicked(i)}>
            <i>{i + 1}</i>{o}
          </button>
        ))}
      </div>
      <p className="jp-why" aria-live="polite">{picked < 0 ? "Pilih satu jawaban untuk melihat alasannya." : picked === s.right ? <><b>Benar.</b> {s.why}</> : "Belum tepat, coba sekali lagi."}</p>
    </div>
  );
}

export function JftProgram() {
  useWidePage();
  const top = useSearchParams().get("atas") ?? "1";
  const [level, setLevel] = useState(2);
  const [part, setPart] = useState(0);
  const [stage, setStage] = useState(1);
  const [work, setWork] = useState(0);
  const own = JFT_BOOK.lessons.filter((l) => l.w === stage);
  const w = JFT_BOOK.weeks;
  return (
    <div className="ix gx jp" data-testid="jft-hub">
      <section className="gx-hero" aria-labelledby="jp-title">
        <div className="mcl-crumbs">
          <ClassBackButton fallback={PROGRAMS_HREF} />
          <nav aria-label="Breadcrumb" className="mcl-crumb-list">
            <Link href={PROGRAM_CRUMB.href}>{PROGRAM_CRUMB.label}</Link>
            <span aria-hidden>›</span>
            <strong aria-current="page">{COURSE_LABEL_JFT}</strong>
          </nav>
        </div>
        <div className="lp-wrap gx-row">
          <div className="gx-say">
            <p className="ix-name">{COURSE_LABEL_JFT} <span lang="ja">試験対策</span></p>
            <h1 id="jp-title"><span>Lulus ujiannya, </span><span>paham Jepangnya.</span></h1>
            <p className="ix-lead">Soal JFT-Basic diambil dari kehidupan sehari-hari di Jepang. Di sini kamu belajar per bagian ujian, lalu mencobanya dalam simulasi 60 menit.</p>
            <div className="ix-go">
              <Link href={JFT_BOOK_CLASS} className="ix-cta">Mulai persiapan</Link>
              <a href="#simulasi">Lihat simulasinya</a>
            </div>
          </div>
          {top === "1" ? <HeroPapers /> : top === "2" ? <HeroScreen /> : <HeroBook />}
        </div>
      </section>

      <section id="target" className="jp-target" aria-labelledby="jp-target">
        <div className="lp-wrap">
          <div>
            <h2 id="jp-target">Satu ujian, tiga level. Kamu mengejar yang mana?</h2>
            <p className="ix-lead">Sejak Agustus 2026, satu ujian JFT-Basic menilai tiga level sekaligus. Tekan satu level untuk melihat kegunaannya.</p>
          </div>
          <div>
            <div className="jp-scale" role="group" aria-label="Level JFT-Basic menurut nilai">
              <span className="jp-below"><small>10</small></span>
              {LEVELS.map((l, i) => (
                <button key={l.name} type="button" style={{ flexGrow: l.to - l.from + 1 }} aria-pressed={i === level} onClick={() => setLevel(i)}>
                  <b>{l.name}</b><small>{l.from}</small>
                </button>
              ))}
              <small className="jp-end">250</small>
            </div>
            <dl aria-live="polite">
              <div><dt>Yang bisa kamu lakukan</dt><dd>{LEVELS[level].what}</dd></div>
              <div><dt>Dipakai untuk</dt><dd>{LEVELS[level].use}.{level === 2 && " Beberapa bidang kerja meminta syarat tambahan."}</dd></div>
            </dl>
            <p className="ix-note">Diringkas dari <a href="https://www.jpf.go.jp/jft-basic/e/about/index.html">situs resmi Japan Foundation</a>.</p>
          </div>
        </div>
      </section>

      <section id="bagian" className="jp-four" aria-labelledby="jp-four">
        <div className="lp-wrap">
          <h2 id="jp-four">Empat bagian ujian. Coba satu soal dari setiap bagian.</h2>
          <div className="jp-tabs" role="group" aria-label="Bagian ujian">
            {SAMPLES.map((s, i) => (
              <button key={s.ja} type="button" className={`is-p${i}`} aria-pressed={i === part} onClick={() => setPart(i)}>
                <small>{i + 1}</small><b lang="ja">{s.ja}</b><span>{s.name}</span>
              </button>
            ))}
          </div>
          <div className={`jp-try is-p${part}`}>
            <Question key={part} at={part} />
            <div className="jp-learn">
              <h3>{SAMPLES[part].name}</h3>
              <p>{SAMPLES[part].tests}</p>
              <p className="jp-links">
                {SAMPLES[part].learn.map(([n, href]) => <Link key={n} href={href}>Belajar {n}</Link>)}
                <Link href="/exam/prep?exam=jft">Latihan soal bagian ini</Link>
              </p>
            </div>
          </div>
          <p className="ix-note">Contoh soal dibuat MANABI, bukan soal resmi JFT-Basic.</p>
        </div>
      </section>

      <section id="persiapan" className="jp-plan" aria-labelledby="jp-plan">
        <div className="lp-wrap">
          <Link href={`${CURRICULUM_PATH}${JFT_BOOK.home}`} className="jp-cover">
            {/* eslint-disable-next-line @next/next/no-img-element -- gambar statis dari /public */}
            <img src="/about/kurikulum-sampul-jft-532.webp" srcSet="/about/kurikulum-sampul-jft-532.webp 532w, /about/kurikulum-sampul-jft.webp 1064w" sizes="240px" width={532} height={756} alt="Sampul buku Persiapan JFT-Basic A2" />
          </Link>
          <div>
            <h2 id="jp-plan">Persiapannya 60 pertemuan, selesai dalam 12 minggu.</h2>
            <p className="ix-lead">Satu pertemuan membahas satu bentuk soal: cara mengenalinya, triknya, lalu latihannya. Kotak bergaris tebal adalah gerbang, tempat kamu diuji sebelum lanjut.</p>
            <div className="jp-map">
              {w.map((x) => (
                <button key={x.n} type="button" className={`is-s${x.n}`} aria-pressed={x.n === stage} onClick={() => setStage(x.n)}>
                  <span className="jp-map-n">{x.t}</span>
                  <span className="jp-cells" aria-hidden>
                    {JFT_BOOK.lessons.filter((l) => l.w === x.n).map((l) => <i key={l.n} className={l.k === "g" ? "is-gate" : ""}>{l.n}</i>)}
                  </span>
                </button>
              ))}
            </div>
            <div className="jp-list" aria-live="polite">
              <h3>{w[stage].t} <span lang="ja">{JFT_PARTS[stage].ja}</span></h3>
              <ol className="mnb-scroll">{own.map((l) => <li key={l.n}><i>{l.n}</i>{l.p}</li>)}</ol>
            </div>
            <div className="ix-go">
              <Link href={JFT_BOOK_CLASS} className="ix-cta">Buka kelasnya</Link>
              <Link href={`${CURRICULUM_PATH}${JFT_BOOK.home}`}>Lihat bukunya</Link>
            </div>
          </div>
        </div>
      </section>

      <section id="simulasi" className="jp-sim" aria-labelledby="jp-sim">
        <div className="lp-wrap">
          <div>
            <h2 id="jp-sim">Simulasi 60 menit, sekitar 50 soal.</h2>
            <p className="ix-lead">Empat bagian, sekitar 12 soal per bagian, sama seperti ujian resminya. Biasakan tiga hal ini sebelum hari ujian.</p>
            <ol className="jp-rules">
              <li><b>Tidak bisa mundur bagian.</b> Periksa jawabanmu sebelum pindah.</li>
              <li><b>Suara diputar paling banyak dua kali.</b> Baca pilihannya dulu.</li>
              <li><b>Perintah soal bisa dibaca dalam bahasa Indonesia.</b> Soalnya tetap bahasa Jepang.</li>
            </ol>
            <div className="ix-go">
              <Link href={examSetupHref("jft")} className="ix-cta">Siapkan simulasi JFT</Link>
              <Link href="/exam/prep?exam=jft">Latihan per bagian dulu</Link>
            </div>
          </div>
          <div className="jp-result">
            <p className="jp-tag">Contoh hasil</p>
            <h3>Setelah simulasi, kamu tahu harus belajar apa.</h3>
            <div className="jp-bars">
              {SAMPLES.map((s, i) => (
                <div key={s.ja} className={`is-p${i}`}>
                  <span><b lang="ja">{s.ja}</b><small>{s.name}</small></span>
                  <span className="jp-bar" aria-hidden><i style={{ width: `${RESULT[i]}%` }} /></span>
                  <b>{RESULT[i]}%</b>
                </div>
              ))}
            </div>
            <div className="jp-next">
              <p><b>Terlemah: Mendengar.</b> Mulai dari sini:</p>
              <ol>
                <li><i>1</i><Link href="#simulasi">Lihat pembahasan soal yang salah</Link></li>
                <li><i>2</i><Link href="#simulasi">Pertemuan 34: Jawaban yang berubah di tengah percakapan</Link></li>
                <li><i>3</i><Link href="#simulasi">Ikuti simulasi lagi</Link></li>
              </ol>
            </div>
            <p className="ix-note">Yang ditampilkan adalah persentase benar. Nilai resmi 10 sampai 250 dihitung dengan cara berbeda, jadi tidak kami tebak.</p>
          </div>
        </div>
      </section>

      <section id="kerja" className="gx-in jp-in" aria-labelledby="jp-in">
        <div className="lp-wrap">
          <div>
            <h2 id="jp-in">Kalimat pertamamu di tempat kerja</h2>
            <p className="ix-lead">Pilih tempat yang kamu tuju.</p>
            <div className="jp-work" role="group" aria-label="Tempat tujuan">
              {WORK.map(([n], i) => <button key={n} type="button" aria-pressed={i === work} onClick={() => setWork(i)}>{n}</button>)}
            </div>
          </div>
          <div className="jp-say" aria-live="polite">
            <p lang="ja">「{WORK[work][1]}」</p>
            <p>{WORK[work][2]}</p>
            <div className="ix-go"><Link href={JFT_BOOK_CLASS} className="ix-cta">Mulai persiapan</Link></div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- foto Sensei dari /public */}
          <img src="/home/sensei-welcome.webp" width={1126} height={1080} alt="Manabi Sensei" />
        </div>
      </section>
    </div>
  );
}
