import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  CalendarClock,
  ChartColumnIncreasing,
  CircleCheck,
  ClipboardList,
  GraduationCap,
  MessageCircleQuestion,
  PlayCircle,
  Shuffle,
  Timer,
  UsersRound,
} from "lucide-react";
import { ManabiLogo } from "@/components/brand/manabi-logo";
import { COURSE_LABEL_JFT, COURSE_LABEL_JFT_JA, COURSE_LABEL_JLPT, COURSE_LABEL_JLPT_JA } from "@/lib/course-labels";
import { LandingNav } from "./landing-nav";
import { MAPLE_PATH, MAPLE_STEM, MAPLE_VEINS } from "./maple-leaf";
import { SenseiWithNameTag } from "./sensei-name-tag";
import "./landing.css";

/**
 * Landing page publik MANABI (halaman utama "/" untuk pengunjung yang belum login).
 * Paket: ~/Downloads/MANABI_LandingPage_Complete_Package, docs/56. Hanya frontend.
 * - Pemandangan utama "Serene Autumn Garden Retreat" (gambar user, 2172x724) tampil UTUH tanpa crop:
 *   width 100%, height auto, srcset dari ukuran asli ke bawah (tidak pernah diperbesar).
 * - Yang dipertahankan dari identitas lama hanya lambang (manabi-mark.svg via ManabiLogo) dan tagline.
 * - Tidak ada data personal (Lanjutkan Belajar, progres, jadwal), testimoni palsu, atau angka klaim.
 * - Semua teks hitam, merah hanya aksen non-teks.
 */

const HERO_SRC = "/landing/autumn-garden-retreat";
const HERO_W = 2172;
const HERO_H = 724;
const HERO_SRCSET = [720, 1086, 1600, 2172].map((w) => `${HERO_SRC}-${w}.webp ${w}w`).join(", ");

/** Satu definisi daun momiji di halaman, dipakai ulang lewat <use>. */
function MapleSymbol() {
  return (
    <svg width="0" height="0" className="lp-sr-svg" aria-hidden focusable="false">
      <symbol id="lp-maple" viewBox="0 0 100 100">
        <path d={MAPLE_STEM} fill="currentColor" opacity="0.85" />
        <path d={MAPLE_PATH} fill="currentColor" />
        <path d={MAPLE_VEINS} fill="none" stroke="#fff" strokeOpacity="0.38" strokeWidth="1.4" strokeLinecap="round" />
      </symbol>
    </svg>
  );
}

function Leaf({ className, color = "#c93627" }: { className?: string; color?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden focusable="false" style={{ color }}>
      <use href="#lp-maple" />
    </svg>
  );
}

function SectionHead({ eyebrow, title, sub, id }: { eyebrow: string; title: string; sub: string; id?: string }) {
  return (
    <div className="lp-section-head">
      <p className="lp-eyebrow">{eyebrow}</p>
      <h2 id={id}>{title}</h2>
      <p>{sub}</p>
    </div>
  );
}

const PROGRAMS = [
  { key: "kanji", ja: "漢字", title: "Kanji Program", body: "Pelajari huruf kanji dari dasar hingga mahir, lengkap dengan urutan goresan.", href: "/kanji" },
  { key: "grammar", ja: "文法", title: "Grammar Program", body: "Kuasai pola kalimat dan tata bahasa Jepang langkah demi langkah.", href: "/grammar" },
  { key: "vocab", ja: "語彙", title: "Vocabulary Program", body: "Perkaya kosakata sesuai tema, level, dan situasi sehari-hari.", href: "/library/vocabulary" },
  { key: "reading", ja: "読解", title: "Reading Program", body: "Tingkatkan kemampuan memahami berbagai teks bahasa Jepang.", href: "/practice/reading" },
  { key: "choukai", ja: "聴解", title: "Choukai Program", body: "Latih kemampuan mendengar lewat dialog dan percakapan nyata.", href: "/practice/choukai" },
] as const;

const FEATURED = [
  { key: "jlpt", ja: "試験", tag: "N5 sampai N1", title: COURSE_LABEL_JLPT, sub: COURSE_LABEL_JLPT_JA, body: "Persiapan bertahap N5 sampai N1 dengan strategi, latihan, dan simulasi ujian.", href: "/course/jlpt" },
  { key: "daily", ja: "生活", tag: "Praktis", title: "Japanese for Daily Life", sub: "日常の日本語", body: "Bahasa Jepang untuk aktivitas sehari-hari, seperti belanja, bekerja, dan bepergian.", href: "/practice/choukai/learning" },
  { key: "jft", ja: "仕事", tag: "Kerja di Jepang", title: COURSE_LABEL_JFT, sub: COURSE_LABEL_JFT_JA, body: "Persiapan lengkap dan simulasi soal ujian JFT (Japan Foundation Test) untuk bekerja dan beraktivitas di Jepang.", href: "/course/jft" },
  { key: "intro", ja: "入門", tag: "Pemula", title: "Introduce to Japanese", sub: "はじめての日本語", body: "Mulai dari hiragana, katakana, dan salam dasar dengan urutan goresan asli.", href: "/course/introduce-to-japanese" },
  { key: "kanji", ja: "漢字", tag: "Modul 50 kanji", title: "Kanji Master Class", sub: "漢字マスター", body: "Kuasai kanji secara sistematis dari N5 hingga N1, lima puluh kanji per modul.", href: "/kanji" },
] as const;

const BENEFITS = [
  { icon: GraduationCap, title: "Program Lengkap dan Terstruktur", body: "Dari huruf dasar hingga persiapan ujian JLPT dan JFT." },
  { icon: Timer, title: "Simulasi Ujian", body: "Latihan dengan waktu, navigasi soal, dan pembahasan." },
  { icon: BookOpenCheck, title: "Didampingi マナビ先生", body: "Asisten AI untuk bertanya dan memahami materi kapan saja." },
  { icon: UsersRound, title: "Dibimbing Tim Sensei", body: "Dukungan pengajar untuk materi yang sulit." },
  { icon: ChartColumnIncreasing, title: "Progres Belajar Terukur", body: "Riwayat dan hasil latihan tersimpan di akun Anda." },
  { icon: CalendarClock, title: "Belajar Fleksibel", body: "Belajar sesuai waktu dan ritme Anda, di laptop atau HP." },
] as const;

export function LandingPage() {
  return (
    <div className="lp" data-testid="landing-page">
      <a className="lp-skip" href="#lp-main">
        Lewati ke konten
      </a>
      <MapleSymbol />
      <LandingNav />

      <main id="lp-main">
        {/* HERO: gambar utuh, tidak di-crop */}
        <section className="lp-hero" id="beranda" aria-labelledby="lp-hero-title">
          <div className="lp-hero-media">
            {/* eslint-disable-next-line @next/next/no-img-element -- srcset manual dari ukuran asli, tanpa crop/upscale */}
            <img
              src={`${HERO_SRC}-1600.webp`}
              srcSet={HERO_SRCSET}
              sizes="(min-width: 2172px) 2172px, 100vw"
              width={HERO_W}
              height={HERO_H}
              alt="Pemandangan taman Jepang musim gugur: daun momiji, sungai, jembatan kayu, dan pegunungan"
              fetchPriority="high"
              decoding="async"
              data-testid="lp-hero-image"
            />
          </div>
          <div className="lp-hero-copy">
            <div className="lp-wrap">
              <div className="lp-hero-text">
                <p className="lp-eyebrow">Selamat datang di MANABI</p>
                <h1 id="lp-hero-title">
                  Belajar Bahasa Jepang Lebih Mudah, Terarah, dan <span className="lp-underline">Didampingi.</span>
                </h1>
                <p className="lp-hero-sub">
                  Platform belajar bahasa Jepang yang lengkap dan interaktif, didukung oleh マナビ先生 serta Tim Sensei untuk pengalaman
                  belajar yang lebih optimal.
                </p>
                <div className="lp-actions">
                  <Link href="/register" className="lp-btn lp-btn-red" data-testid="lp-hero-start">
                    Mulai Belajar Gratis <ArrowRight className="size-4" aria-hidden />
                  </Link>
                  <a href="#program" className="lp-btn lp-btn-outline">
                    <PlayCircle className="size-4" aria-hidden /> Lihat Panduan
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* PROGRAM BELAJAR UTAMA */}
        <section className="lp-section lp-wrap" id="program" aria-labelledby="lp-program-title">
          <SectionHead
            id="lp-program-title"
            eyebrow="Pilih jalur belajarmu"
            title="Program Belajar Utama"
            sub="Pilih program sesuai fokus belajar Anda, dari fondasi hingga mahir."
          />
          <div className="lp-program-grid">
            {PROGRAMS.map((p) => (
              <Link key={p.key} href={p.href} className={`lp-program lp-tone-${p.key}`} data-testid={`lp-program-${p.key}`}>
                <span className="lp-program-art" aria-hidden>
                  <span className="lp-seal" lang="ja">
                    {p.ja}
                  </span>
                  <Leaf className="lp-program-leaf" />
                </span>
                <span className="lp-program-title">{p.title}</span>
                <span className="lp-program-body">{p.body}</span>
                <span className="lp-arrow" aria-hidden>
                  <ArrowRight className="size-4" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* マナビ先生 + TIM SENSEI */}
        <section className="lp-section lp-wrap lp-support" aria-label="Pendamping belajar">
          <article className="lp-support-card lp-support-ai" data-testid="lp-sensei-card">
            <SenseiWithNameTag className="lp-sensei-figure" />
            <div className="lp-support-copy">
              <span className="lp-chip">AI Assistant</span>
              <h2 lang="ja">マナビ先生</h2>
              <p>Asisten belajar berbasis AI yang siap mendampingi Anda kapan saja.</p>
              <ul className="lp-checks">
                <li><CircleCheck aria-hidden /> Menjawab pertanyaan belajar</li>
                <li><CircleCheck aria-hidden /> Menjelaskan materi secara jelas</li>
                <li><CircleCheck aria-hidden /> Memberikan latihan tambahan</li>
                <li><CircleCheck aria-hidden /> Merekomendasikan jalur belajar</li>
              </ul>
            </div>
          </article>
          <article className="lp-support-card lp-support-team" data-testid="lp-team-card">
            <div className="lp-team-art" aria-hidden>
              <span className="lp-team-seal" lang="ja">先生</span>
              <span className="lp-team-bubble"><MessageCircleQuestion /></span>
              <span className="lp-team-bubble is-b"><UsersRound /></span>
              <Leaf className="lp-team-leaf" color="#e77936" />
            </div>
            <div className="lp-support-copy">
              <span className="lp-chip is-blue">Dukungan Pengajar</span>
              <h2>Tim Sensei</h2>
              <p>Terhubung dengan tim pengajar MANABI untuk bimbingan yang lebih personal dan menyeluruh.</p>
              <ul className="lp-checks is-blue">
                <li><CircleCheck aria-hidden /> Konsultasi rencana belajar</li>
                <li><CircleCheck aria-hidden /> Bantuan memahami materi sulit</li>
                <li><CircleCheck aria-hidden /> Feedback latihan dan tugas</li>
                <li><CircleCheck aria-hidden /> Pendampingan progres belajar</li>
              </ul>
            </div>
          </article>
        </section>

        {/* SIMULASI UJIAN */}
        <section className="lp-section lp-wrap" id="simulasi" aria-labelledby="lp-exam-title">
          <div className="lp-exam">
            <div className="lp-exam-copy">
              <SectionHead
                id="lp-exam-title"
                eyebrow="Latihan dengan pengalaman terarah"
                title="Simulasi Ujian"
                sub={`Rasakan suasana ujian lewat latihan dengan pengaturan waktu, variasi soal, dan evaluasi hasil untuk ${COURSE_LABEL_JLPT} dan ${COURSE_LABEL_JFT}.`}
              />
              <ul className="lp-exam-points">
                <li>
                  <span className="lp-icon-ring"><Shuffle aria-hidden /></span>
                  <span><b>Soal Acak dan Bervariasi</b>Soal diambil dari bank soal dan cakupan materi sesuai level.</span>
                </li>
                <li>
                  <span className="lp-icon-ring"><ClipboardList aria-hidden /></span>
                  <span><b>Format Ujian yang Tertata</b>Struktur bagian, durasi, dan navigasi soal seperti saat ujian.</span>
                </li>
                <li>
                  <span className="lp-icon-ring"><ChartColumnIncreasing aria-hidden /></span>
                  <span><b>Evaluasi dan Analisis</b>Hasil, pembahasan, dan rekomendasi materi untuk diperbaiki.</span>
                </li>
              </ul>
              <div className="lp-actions">
                <Link href="/course/jlpt" className="lp-btn lp-btn-red">
                  {COURSE_LABEL_JLPT} <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link href="/course/jft" className="lp-btn lp-btn-outline">
                  {COURSE_LABEL_JFT}
                </Link>
              </div>
            </div>
            <figure className="lp-exam-demo" data-testid="lp-exam-demo">
              <div className="lp-screen" aria-hidden>
                <div className="lp-screen-top">
                  <span className="lp-screen-brand">MANABI</span>
                  <span>Simulasi Ujian · N3</span>
                  <span className="lp-screen-timer">残り時間 00:59:32</span>
                </div>
                <div className="lp-screen-body" lang="ja">
                  <p className="lp-screen-q">問題 1</p>
                  <p>（　）に入れるのに最もよいものを、1・2・3・4から一つえらびなさい。</p>
                  <p className="lp-screen-sentence">雨が降りそうなので、（　）かさを持って出かけた。</p>
                  <ol className="lp-screen-choices">
                    <li>1 ねんのため</li>
                    <li>2 そのうち</li>
                    <li>3 いまにも</li>
                    <li>4 さっそく</li>
                  </ol>
                </div>
                <div className="lp-screen-bar"><span /></div>
              </div>
              <figcaption>Ilustrasi antarmuka simulasi. Contoh soal buatan MANABI, bukan soal resmi ujian.</figcaption>
            </figure>
          </div>
        </section>

        {/* PROGRAM UNGGULAN */}
        <section className="lp-section lp-wrap" id="unggulan" aria-labelledby="lp-featured-title">
          <SectionHead
            id="lp-featured-title"
            eyebrow="Pilihan program terarah"
            title="Program Unggulan MANABI"
            sub="Program pilihan untuk tujuan belajar, studi, dan karier Anda."
          />
          <div className="lp-featured-grid">
            {FEATURED.map((f) => (
              <Link key={f.key} href={f.href} className={`lp-featured lp-feat-${f.key}`} data-testid={`lp-featured-${f.key}`}>
                <span className="lp-featured-art" aria-hidden>
                  <span className="lp-featured-ja" lang="ja">{f.ja}</span>
                  <Leaf className="lp-featured-leaf a" />
                  <Leaf className="lp-featured-leaf b" color="#e8a13e" />
                </span>
                <span className="lp-featured-tag">{f.tag}</span>
                <span className="lp-featured-title">{f.title}</span>
                <span className="lp-featured-sub" lang="ja">{f.sub}</span>
                <span className="lp-featured-body">{f.body}</span>
                <span className="lp-featured-more">
                  Pelajari program <ArrowRight className="size-4" aria-hidden />
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* KEUNGGULAN */}
        <section className="lp-section lp-wrap" id="keunggulan" aria-labelledby="lp-benefit-title">
          <SectionHead
            id="lp-benefit-title"
            eyebrow="Alasan memilih MANABI"
            title="Keunggulan MANABI"
            sub="Pengalaman belajar bahasa Jepang yang lengkap, interaktif, dan terarah."
          />
          <div className="lp-benefit-grid">
            {BENEFITS.map((b) => (
              <div key={b.title} className="lp-benefit">
                <span className="lp-icon-ring"><b.icon aria-hidden /></span>
                <h3>{b.title}</h3>
                <p>{b.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* TESTIMONI: belum ada ulasan terverifikasi, jadi tidak menampilkan contoh palsu */}
        <section className="lp-section lp-wrap" id="testimoni" aria-labelledby="lp-testi-title">
          <SectionHead
            id="lp-testi-title"
            eyebrow="Cerita komunitas"
            title="Apa Kata Pengguna MANABI?"
            sub="Kami hanya menampilkan ulasan asli dari pengguna MANABI."
          />
          <div className="lp-testi-empty" data-testid="lp-testimonials-empty">
            <Leaf className="lp-testi-leaf" />
            <p>Belum ada testimoni yang terverifikasi. Ulasan pengguna akan tampil di sini setelah dikumpulkan dan diperiksa.</p>
            <Link href="/register" className="lp-btn lp-btn-outline lp-btn-sm">
              Jadi bagian dari MANABI
            </Link>
          </div>
        </section>

        {/* CTA */}
        <section className="lp-wrap lp-cta-wrap" aria-labelledby="lp-cta-title">
          <div className="lp-cta">
            <Leaf className="lp-cta-leaf l1" />
            <Leaf className="lp-cta-leaf l2" color="#e77936" />
            <Leaf className="lp-cta-leaf r1" color="#b92c2b" />
            <Leaf className="lp-cta-leaf r2" color="#e8a13e" />
            <h2 id="lp-cta-title">Mulai Perjalanan Belajar Bahasa Jepang Bersama MANABI</h2>
            <p>Wujudkan tujuan Anda, dari belajar dasar hingga persiapan ujian dan karier di Jepang.</p>
            <div className="lp-actions is-center">
              <Link href="/register" className="lp-btn lp-btn-red">
                Mulai Belajar Gratis <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link href="/login" className="lp-btn lp-btn-outline">
                Sudah punya akun? Masuk
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-footer" data-testid="lp-footer">
        <div className="lp-wrap lp-footer-grid">
          <div className="lp-footer-brand">
            <ManabiLogo size="sm" tagline testId="lp-footer-logo" />
          </div>
          <div>
            <h3>Program Belajar</h3>
            {PROGRAMS.map((p) => (
              <Link key={p.key} href={p.href}>{p.title}</Link>
            ))}
          </div>
          <div>
            <h3>Program Unggulan</h3>
            {FEATURED.map((f) => (
              <Link key={f.key} href={f.href}>{f.title}</Link>
            ))}
          </div>
          <div>
            <h3>Akun</h3>
            <Link href="/login">Masuk</Link>
            <Link href="/register">Daftar</Link>
            <Link href="/student-portal">Student Portal</Link>
          </div>
        </div>
        <div className="lp-wrap lp-copyright">
          <span>© 2026 MANABI. All rights reserved.</span>
          <span lang="ja">学び続ける、成長する。</span>
        </div>
      </footer>
    </div>
  );
}
