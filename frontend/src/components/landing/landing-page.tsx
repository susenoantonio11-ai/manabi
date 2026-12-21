import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Box,
  CalendarDays,
  ChartColumnIncreasing,
  ChevronDown,
  CircleCheck,
  ClipboardList,
  Crown,
  Flame,
  GraduationCap,
  Play,
  Search,
  Star,
  Target,
  UsersRound,
} from "lucide-react";
import { ManabiLogo } from "@/components/brand/manabi-logo";
import { COURSE_LABEL_JFT, COURSE_LABEL_JLPT } from "@/lib/course-labels";
import { CtaScene, FooterScene, MomijiBranch, PagodaWatercolor, SocialIcons } from "./landing-art";
import { ExamDemo } from "./exam-demo";
import { LandingNav } from "./landing-nav";
import { LANDING_MENU } from "./landing-menu";
import { MAPLE_PATH, MAPLE_STEM, MAPLE_VEINS } from "./maple-leaf";
import { SenseiWithNameTag } from "./sensei-name-tag";
import { TestimonialCarousel } from "./testimonial-carousel";
import "./landing.css";

/**
 * Landing page publik MANABI ("/") untuk pengunjung yang belum login, docs/56.
 * Revisi 2026-12-21 (user): selain lambang dan foto pemandangan, desain harus 100% mengikuti mockup
 * "MANABI Japanese Learning Platform Showcase" + "MANABI Autumn Japanese Learning UI".
 * - Foto pemandangan "Serene Autumn Garden Retreat" (2172x724) tampil UTUH tanpa crop, srcset, tidak diperbesar.
 * - Gambar kartu = ilustrasi dari user (public/landing/<nama>-{640,960,full}.webp), utuh tanpa crop.
 * - Teks hitam (rule 1): judul yang merah di mockup dibuat hitam, merah tetap sebagai aksen.
 * - Testimoni mockup adalah contoh: kartu diberi label "Contoh", tidak ada nama asli palsu.
 */

const HERO_SRC = "/landing/autumn-garden-retreat";
const HERO_SRCSET = [720, 1086, 1600, 2172].map((w) => `${HERO_SRC}-${w}.webp ${w}w`).join(", ");

/** Ukuran asli tiap ilustrasi kartu dari user. */
const ART = {
  kanji: [1536, 1024],
  grammar: [1536, 1024],
  vocabulary: [1536, 1024],
  reading: [1536, 1024],
  choukai: [1536, 1024],
  jlpt: [1672, 941],
  "daily-japanese": [1671, 941],
  jft: [1671, 941],
  "business-japanese": [1671, 941],
  "tim-sensei": [1672, 941],
} as const;
type ArtName = keyof typeof ART;

/** Gambar utuh (tanpa crop): srcset 640/960/asli, tidak pernah diperbesar melewati ukuran asli. */
function CardImage({ name, alt, sizes, className }: { name: ArtName; alt: string; sizes: string; className?: string }) {
  const [w, h] = ART[name];
  const base = `/landing/${name}`;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- srcset manual dari ukuran asli
    <img
      className={className}
      src={`${base}-960.webp`}
      srcSet={`${base}-640.webp 640w, ${base}-960.webp 960w, ${base}-full.webp ${w}w`}
      sizes={sizes}
      width={w}
      height={h}
      alt={alt}
      loading="lazy"
      decoding="async"
    />
  );
}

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

function Title({ id, title, sub, crown = false }: { id: string; title: string; sub?: string; crown?: boolean }) {
  return (
    <div className="lp-title">
      {crown ? <Crown className="lp-title-crown" aria-hidden /> : <span className="lp-title-bar" aria-hidden />}
      <div>
        <h2 id={id}>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
    </div>
  );
}

const PROGRAMS: { key: string; art: ArtName; title: string; body: string; href: string; alt: string }[] = [
  { key: "kanji", art: "kanji", title: "Kanji Program", body: "Pelajari huruf kanji dari dasar hingga mahir.", href: "/kanji", alt: "Menulis kaligrafi 学び dengan kuas di kuil musim gugur" },
  { key: "grammar", art: "grammar", title: "Grammar Program", body: "Kuasai pola kalimat dan tata bahasa Jepang.", href: "/grammar", alt: "Tumpukan buku 文法 level N5 sampai N1" },
  { key: "vocab", art: "vocabulary", title: "Vocabulary Program", body: "Perkaya kosakata sesuai tema, level, dan situasi sehari-hari.", href: "/library/vocabulary", alt: "Kartu kosakata 語彙 N5 sampai N1" },
  { key: "reading", art: "reading", title: "Reading Program", body: "Tingkatkan kemampuan memahami berbagai teks bahasa Jepang.", href: "/practice/reading", alt: "Koran bahasa Jepang di meja kayu" },
  { key: "choukai", art: "choukai", title: "Choukai Program", body: "Latih kemampuan mendengarkan melalui dialog, berita, dan percakapan.", href: "/practice/choukai", alt: "Belajar 聴解 dengan headphone dan laptop" },
];

const FEATURED: {
  key: string;
  art: ArtName;
  badge?: { label: string; tone: "red" | "gold" | "blue"; flame?: boolean };
  title: string;
  body: string;
  href: string;
  alt: string;
}[] = [
  { key: "jlpt", art: "jlpt", badge: { label: "Populer", tone: "red", flame: true }, title: COURSE_LABEL_JLPT, body: "Persiapan lengkap N5 sampai N1 dengan strategi, latihan, dan simulasi ujian.", href: "/course/jlpt", alt: "Buku persiapan N5 sampai N1 dengan latar Gunung Fuji dan pagoda" },
  { key: "daily", art: "daily-japanese", badge: { label: "Rekomendasi", tone: "gold" }, title: "Japanese for Daily Life", body: "Kuasai bahasa Jepang untuk aktivitas sehari-hari, seperti belanja, bekerja, dan bepergian.", href: "/practice/choukai/learning", alt: "Desa Jepang musim gugur dengan sungai dan jembatan" },
  { key: "jft", art: "jft", badge: { label: "Baru", tone: "blue" }, title: COURSE_LABEL_JFT, body: "Persiapan lengkap dan simulasi soal ujian JFT (Japan Foundation Test) untuk bekerja di Jepang.", href: "/course/jft", alt: "Buku bahasa Jepang untuk kerja, helm, dan seragam kerja" },
  { key: "business", art: "business-japanese", title: "Business Japanese", body: "Pelajari bahasa Jepang untuk dunia kerja, wawancara, dan komunikasi profesional.", href: "/practice/choukai/learning", alt: "Percakapan bisnis bahasa Jepang di beranda musim gugur" },
  { key: "kanji", art: "kanji", badge: { label: "Unggulan", tone: "gold" }, title: "Kanji Master Class", body: "Kuasai kanji secara sistematis mulai dari dasar hingga level lanjutan.", href: "/kanji", alt: "Menulis kaligrafi 学び dengan kuas" },
];

const BENEFITS = [
  { icon: GraduationCap, title: "Program Lengkap dan Terstruktur", body: "Dari dasar hingga persiapan ujian (JLPT & JFT)." },
  { icon: Target, title: "Simulasi Ujian Seperti Asli", body: "Latihan dengan format dan tingkat kesulitan mendekati ujian." },
  { icon: Bot, title: "Didampingi マナビ先生", body: "AI Assistant untuk belajar kapan saja." },
  { icon: UsersRound, title: "Dibimbing Tim Sensei", body: "Dukungan langsung dari tim pengajar." },
  { icon: ChartColumnIncreasing, title: "Materi Berkualitas", body: "Materi tersusun per level dengan progres terukur." },
  { icon: CalendarDays, title: "Fleksibel Kapan Saja", body: "Belajar sesuai waktu dan ritme Anda." },
];

/** Halaman yang belum ada ditampilkan sebagai teks biasa (bukan tautan mati). */
const ABOUT_LINKS: { label: string; href?: string }[] = [
  { label: "Profil" },
  { label: "Tim Sensei", href: "#pendamping" },
  { label: "Kontak" },
  { label: "Kebijakan Privasi" },
  { label: "Syarat & Ketentuan" },
];

export function LandingPage() {
  const features = LANDING_MENU.find((m) => m.label === "Fitur")?.children ?? [];
  return (
    <div className="lp" data-testid="landing-page">
      <MapleSymbol />
      <a className="lp-skip" href="#lp-main">
        Lewati ke konten
      </a>
      <LandingNav />

      <main id="lp-main">
        {/* ============ HERO ============ */}
        <section className="lp-hero" id="beranda" aria-labelledby="lp-hero-title">
          <MomijiBranch className="lp-hero-branch" />
          <span className="lp-seigaiha lp-hero-wave" aria-hidden />
          <div className="lp-hero-media">
            {/* eslint-disable-next-line @next/next/no-img-element -- srcset manual dari ukuran asli, tanpa crop/upscale */}
            <img
              src={`${HERO_SRC}-1600.webp`}
              srcSet={HERO_SRCSET}
              sizes="(min-width: 1180px) min(76vw, 2172px), 100vw"
              width={2172}
              height={724}
              alt="Pemandangan taman Jepang musim gugur: daun momiji, sungai, jembatan kayu, dan pegunungan"
              fetchPriority="high"
              decoding="async"
              data-testid="lp-hero-image"
            />
          </div>
          <div className="lp-wrap lp-hero-inner">
            <div className="lp-hero-text">
              <p className="lp-eyebrow">Selamat datang di MANABI</p>
              <h1 id="lp-hero-title">
                Belajar Bahasa Jepang Lebih Mudah, Terarah, dan <span className="lp-accent-word">Didampingi.</span>
              </h1>
              <p className="lp-hero-sub">
                Platform belajar bahasa Jepang yang lengkap, interaktif, dan didukung oleh マナビ先生 serta Tim Sensei untuk pengalaman belajar yang lebih optimal.
              </p>
              <div className="lp-actions">
                <Link href="/register" className="lp-btn lp-btn-red" data-testid="lp-hero-start">
                  Mulai Belajar Gratis <ArrowRight className="size-4" aria-hidden />
                </Link>
                <a href="#program" className="lp-btn lp-btn-outline">
                  <Play className="lp-play-icon" aria-hidden /> Lihat Panduan
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* ============ PROGRAM BELAJAR UTAMA ============ */}
        <section className="lp-section lp-wrap lp-has-branch" id="program" aria-labelledby="lp-program-title">
          <MomijiBranch className="lp-section-branch" flip />
          <Title id="lp-program-title" title="Program Belajar Utama" sub="Pilih program sesuai fokus belajar Anda." />
          <div className="lp-program-grid">
            {PROGRAMS.map((p) => (
              <Link key={p.key} href={p.href} className={`lp-program lp-tone-${p.key}`} data-testid={`lp-program-${p.key}`}>
                <CardImage name={p.art} alt={p.alt} className="lp-program-img" sizes="(min-width: 1100px) 230px, (min-width: 720px) 31vw, 46vw" />
                <span className="lp-program-title">{p.title}</span>
                <span className="lp-program-body">{p.body}</span>
                <span className="lp-arrow" aria-hidden>
                  <ArrowRight />
                </span>
                <span className="lp-seigaiha lp-card-wave" aria-hidden />
              </Link>
            ))}
          </div>
        </section>

        {/* ============ マナビ先生 + TIM SENSEI ============ */}
        <section className="lp-section lp-wrap lp-support" id="pendamping" aria-label="Pendamping belajar">
          <article className="lp-support-card lp-support-ai" data-testid="lp-sensei-card">
            <MomijiBranch className="lp-support-branch" />
            <span className="lp-seigaiha lp-card-wave" aria-hidden />
            <SenseiWithNameTag className="lp-sensei-figure" />
            <div className="lp-support-copy">
              <span className="lp-chip is-red">AI Assistant</span>
              <h2 lang="ja" className="lp-support-title">
                マナビ先生
              </h2>
              <p className="lp-strong">Asisten belajar berbasis AI yang siap mendampingi Anda 24/7.</p>
              <ul className="lp-checks">
                <li><CircleCheck aria-hidden /> Menjawab pertanyaan belajar</li>
                <li><CircleCheck aria-hidden /> Menjelaskan materi secara jelas</li>
                <li><CircleCheck aria-hidden /> Memberikan latihan tambahan</li>
                <li><CircleCheck aria-hidden /> Merekomendasikan jalur belajar</li>
              </ul>
            </div>
          </article>
          <article className="lp-support-card lp-support-team" data-testid="lp-team-card">
            <CardImage name="tim-sensei" alt="Tim Sensei MANABI berkimono di depan kuil musim gugur" className="lp-team-img" sizes="(min-width: 900px) 300px, 92vw" />
            <div className="lp-support-copy">
              <span className="lp-chip is-blue">
                <Search aria-hidden /> Dukungan Pembelajaran
              </span>
              <h2 className="lp-support-title">Tim Sensei</h2>
              <p className="lp-strong">Terhubung langsung dengan tim pengajar MANABI untuk bimbingan yang lebih personal dan menyeluruh.</p>
              <ul className="lp-checks is-blue">
                <li><CircleCheck aria-hidden /> Konsultasi rencana belajar</li>
                <li><CircleCheck aria-hidden /> Bantuan memahami materi sulit</li>
                <li><CircleCheck aria-hidden /> Feedback latihan dan tugas</li>
                <li><CircleCheck aria-hidden /> Pendampingan progres belajar</li>
              </ul>
            </div>
          </article>
        </section>

        {/* ============ SIMULASI UJIAN ============ */}
        <section className="lp-section lp-wrap lp-exam-row" id="simulasi" aria-labelledby="lp-exam-title">
          <div className="lp-exam-card">
            <PagodaWatercolor className="lp-exam-pagoda" />
            <span className="lp-seigaiha lp-card-wave" aria-hidden />
            <Title id="lp-exam-title" title={COURSE_LABEL_JLPT} sub="Rasakan pengalaman ujian seperti aslinya, lengkap dengan waktu, navigasi, dan evaluasi." />
            <ul className="lp-exam-points">
              <li>
                <span className="lp-icon-ring"><Box aria-hidden /></span>
                <span><b>Soal Acak &amp; Realistis</b>Soal diambil acak dari bank soal sesuai pola ujian.</span>
              </li>
              <li>
                <span className="lp-icon-ring"><ClipboardList aria-hidden /></span>
                <span><b>Sesuai Format Ujian</b>Struktur, durasi, dan tipe soal mengikuti level N5 sampai N1.</span>
              </li>
              <li>
                <span className="lp-icon-ring"><ChartColumnIncreasing aria-hidden /></span>
                <span><b>Evaluasi &amp; Analisis</b>Hasil, pembahasan, dan rekomendasi materi perbaikan.</span>
              </li>
            </ul>
          </div>
          <ExamDemo />
        </section>

        {/* ============ PROGRAM UNGGULAN ============ */}
        <section className="lp-section lp-wrap" id="unggulan" aria-labelledby="lp-featured-title">
          <Title
            id="lp-featured-title"
            crown
            title="Program Unggulan MANABI"
            sub="Program pilihan terbaik yang dirancang untuk meningkatkan kemampuan bahasa Jepang Anda secara lebih cepat dan terarah."
          />
          <div className="lp-featured-grid">
            {FEATURED.map((f) => (
              <Link key={f.key} href={f.href} className="lp-featured" data-testid={`lp-featured-${f.key}`}>
                <span className="lp-featured-media">
                  <CardImage name={f.art} alt={f.alt} className="lp-featured-img" sizes="(min-width: 1180px) 230px, (min-width: 760px) 31vw, 92vw" />
                  {f.badge && (
                    <span className={`lp-badge is-${f.badge.tone}`}>
                      {f.badge.flame ? <Flame aria-hidden /> : <Star aria-hidden />} {f.badge.label}
                    </span>
                  )}
                </span>
                <span className="lp-featured-head">
                  <span className="lp-featured-title">{f.title}</span>
                  <span className="lp-arrow is-inline" aria-hidden>
                    <ArrowRight />
                  </span>
                </span>
                <span className="lp-featured-body">{f.body}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* ============ KEUNGGULAN ============ */}
        <section className="lp-section lp-wrap" id="keunggulan" aria-labelledby="lp-benefit-title">
          <div className="lp-benefits">
            <Title id="lp-benefit-title" title="Keunggulan MANABI" sub="Pengalaman belajar bahasa Jepang yang lebih lengkap, interaktif, dan terpercaya." />
            <ul className="lp-benefit-list">
              {BENEFITS.map((b) => (
                <li key={b.title} className="lp-benefit">
                  <b.icon className="lp-benefit-icon" aria-hidden />
                  <span className="lp-benefit-title">{b.title}</span>
                  <span className="lp-benefit-body">{b.body}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ============ TESTIMONI ============ */}
        <section className="lp-section lp-wrap" id="testimoni" aria-labelledby="lp-testi-title">
          <Title id="lp-testi-title" title="Apa Kata Pengguna MANABI?" sub="Contoh tampilan ulasan. Ulasan asli pengguna MANABI akan menggantikan contoh ini setelah terverifikasi." />
          <TestimonialCarousel />
        </section>

        {/* ============ CTA ============ */}
        <section className="lp-wrap lp-cta-wrap" aria-labelledby="lp-cta-title">
          <div className="lp-cta">
            <CtaScene className="lp-cta-scene" />
            <div className="lp-cta-copy">
              <h2 id="lp-cta-title">Mulai Perjalanan Belajar Bahasa Jepang Bersama MANABI</h2>
              <p>Wujudkan impian Anda, dari belajar, ujian, hingga persiapan karier di Jepang.</p>
              <Link href="/register" className="lp-btn lp-btn-red lp-btn-lg">
                Mulai Belajar Gratis <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* ============ FOOTER ============ */}
      <footer className="lp-footer" data-testid="lp-footer">
        <div className="lp-wrap lp-footer-grid">
          <div className="lp-footer-brand">
            <ManabiLogo size="sm" tagline testId="lp-footer-logo" />
            <p lang="ja" className="lp-footer-motto">学び続ける、成長する。</p>
            <SocialIcons className="lp-social" />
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
            <h3>Fitur</h3>
            {features.map((f) => (
              <Link key={f.href} href={f.href}>{f.label}</Link>
            ))}
          </div>
          <div>
            <h3>Tentang MANABI</h3>
            {ABOUT_LINKS.map((a) =>
              a.href ? (
                <a key={a.label} href={a.href}>{a.label}</a>
              ) : (
                <span key={a.label} title="Halaman segera hadir">{a.label}</span>
              ),
            )}
          </div>
        </div>
        <FooterScene className="lp-footer-scene" />
        <div className="lp-wrap lp-copyright">
          <span>© 2026 MANABI. All rights reserved.</span>
          <span className="lp-footer-lang">
            <b>Bahasa:</b> Indonesia <ChevronDown className="size-4" aria-hidden />
          </span>
        </div>
      </footer>
    </div>
  );
}
