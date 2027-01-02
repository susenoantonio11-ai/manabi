"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Pause, Play } from "lucide-react";
import { PROGRAM_HREF, PROGRAM_TEXT, type ProgramSlug } from "@/lib/programs";
import { PROGRAMS_HREF } from "@/lib/course-labels";
import { INTL_LOCALE } from "@/lib/i18n/auth-i18n";
import { useLandingAccount, type Notice } from "./landing-account";
import { useLandingText } from "./use-landing-text";

const KEY = "manabi.promo.paused";
const noSubscribe = () => () => undefined;

function readPaused() {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

/** 0 pagi (4 sampai 10), 1 siang (11 sampai 14), 2 sore (15 sampai 17), 3 malam. Salam gerbong pertama mengikuti jam perangkat. */
const dayPart = () => {
  const h = new Date().getHours();
  return h < 4 || h >= 18 ? 3 : h < 11 ? 0 : h < 15 ? 1 : 2;
};
const everyMinute = (tell: () => void) => {
  const id = setInterval(tell, 60_000);
  return () => clearInterval(id);
};
/** Salam tujuh bahasa, urutan dari user (docs/164, docs/181). Huruf baru di kalimat Khmer, Myanmar, atau Thailand = buat ulang berkas hurufnya (public/home/NOTICE.md). */
const CARS: { lang: string; hello: [string, string, string, string]; invite: string }[] = [
  { lang: "ja", hello: ["皆さん、おはようございます！", "皆さん、こんにちは！", "皆さん、こんにちは！", "皆さん、こんばんは！"], invite: "一緒に勉強しよう！" },
  { lang: "id", hello: ["Selamat pagi!", "Selamat siang!", "Selamat sore!", "Selamat malam!"], invite: "Ayo belajar bersama-sama!" },
  { lang: "vi", hello: ["Chào buổi sáng!", "Chào buổi trưa!", "Chào buổi chiều!", "Chào buổi tối!"], invite: "Cùng nhau học tiếng Nhật nhé!" },
  { lang: "km", hello: ["អរុណសួស្តី!", "ទិវាសួស្តី!", "សាយ័ណ្ហសួស្តី!", "សាយ័ណ្ហសួស្តី!"], invite: "តោះ រៀនភាសាជប៉ុនជាមួយគ្នា!" },
  { lang: "my", hello: ["မင်္ဂလာနံနက်ခင်းပါ!", "မင်္ဂလာနေ့လယ်ခင်းပါ!", "မင်္ဂလာညနေခင်းပါ!", "မင်္ဂလာညချမ်းပါ!"], invite: "ဂျပန်စာ အတူတူ လေ့လာကြစို့!" },
  { lang: "th", hello: ["สวัสดีตอนเช้า!", "สวัสดีตอนบ่าย!", "สวัสดีตอนเย็น!", "สวัสดีตอนค่ำ!"], invite: "มาเรียนภาษาญี่ปุ่นด้วยกันนะ!" },
  { lang: "en", hello: ["Good morning!", "Good afternoon!", "Good afternoon!", "Good evening!"], invite: "Let's learn Japanese together!" },
];

/** Kepala shinkansen, digambar MANABI dengan kode. Keretanya pindah dari tengah beranda ke pita ini (docs/180). */
const Nose = ({ back }: { back?: boolean }) => (
  <li className={back ? "lp-nose is-back" : "lp-nose"} aria-hidden>
    <svg viewBox="0 0 284 64">
      <path d="M284 0H150C96 3 48 28 10 49C-2 55 0 64 12 64H284Z" fill="#fff" />
      <path d="M284 45H18L10 50H284Z" fill="#2f63d6" />
      <path d="M284 53H4C-1 58 2 64 12 64H284Z" fill="#c9d1e0" />
      <path d="M128 9C106 12 88 20 74 28H120C126 28 130 25 130 20Z" fill="#17203f" />
      {[190, 216, 242].map((x) => (
        <rect key={x} x={x} y="14" width="16" height="15" rx="4" fill="#17203f" />
      ))}
    </svg>
  </li>
);

type Message = { ja: string; text: string; go: string; href: string; quote?: string };
const Car = ({ m, copy }: { m: Message; copy: number }) => (
  <li>
    <i lang="ja" aria-hidden>
      {m.ja}
    </i>
    <span>
      {m.text.split("*").map((x, i) => (i % 2 ? <em key={i}>{x}</em> : x))}
      {m.quote && (
        <em lang="ja" translate="no">
          {" "}
          {m.quote}
        </em>
      )}
    </span>
    <Link href={m.href} tabIndex={copy > 0 ? -1 : undefined}>
      {m.go}
    </Link>
  </li>
);

type News = { id: string; title: string; date: string };

/** Berita terbaru di rak Artikel & Bacaan. Dimuat sesudah halaman tampil, supaya isi berita tidak ikut di berkas setiap halaman. */
function useLatestNews() {
  const [news, setNews] = useState<News | null>(null);
  useEffect(() => {
    let alive = true;
    import("@/lib/dokkai-news").then((m) => alive && setNews(m.DOKKAI_NEWS[0] ?? null)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return news;
}

/** Sisa hari sampai tanggal ujian yang dipilih siswa sendiri, dihitung dari jam perangkat saat data akun dimuat. */
function daysLeft(date: string | null | undefined, now: number) {
  const [y, m, d] = (date ?? "").split("-").map(Number);
  if (!y || !m || !d) return null;
  const today = new Date(now);
  const left = Math.round((new Date(y, m - 1, d).getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / 86_400_000);
  return left >= 0 ? left : null;
}

/**
 * Pita pengumuman berbentuk shinkansen (docs/180): setiap gerbong membawa satu pesan, gerbong salam tujuh bahasa sesuai jam berselang-seling dengan gerbong pesan (docs/181).
 * Pita pengumuman yang bergerak di atas header, selalu terlihat di semua halaman (docs/143, docs/178). Isinya hanya hal yang benar di situs ini: tanpa harga, potongan, atau
 * hitung mundur promosi. Berita terbaru dari rak Artikel & Bacaan dan pengingat siswa (kartu ulangan, hari ujian yang ia pilih sendiri)
 * ikut tampil (docs/178). Pesan pertama mengikuti akun: kartu ulangan, program yang dilanjutkan, atau pilih program. Berhenti saat disorot
 * atau dijeda, dan pilihan jeda diingat di perangkat ini.
 */
export function LandingPromo({ ready, items }: { ready: boolean; items: Notice[] }) {
  const { T, locale } = useLandingText();
  const acc = useLandingAccount();
  const news = useLatestNews();
  const live = useSyncExternalStore(noSubscribe, () => true, () => false);
  const part = useSyncExternalStore(everyMinute, dayPart, () => 1);
  const saved = useSyncExternalStore(noSubscribe, readPaused, () => false);
  const [chosen, setChosen] = useState<boolean | null>(null);

  const P = T.promo;
  const paused = chosen ?? saved;
  const toggle = () => {
    setChosen(!paused);
    try {
      window.localStorage.setItem(KEY, paused ? "0" : "1");
    } catch {
      // penyimpanan diblokir: pilihan berlaku sampai halaman dimuat ulang
    }
  };

  // Data akun bisa tiba sebelum header selesai dipasang di atas HTML server. Pesan akun baru dipakai sesudah terpasang, supaya isinya sama.
  const data = live && acc.state === "user" && ready ? acc.data : null; // belum dimuat atau gagal: jangan menebak
  const slug = data?.enrollments.find((e) => e.status === "active")?.program as ProgramSlug | undefined;
  const due = items.find((n) => n.id.startsWith("due"));
  const own: Message | null = !data
    ? null
    : due
      ? { ja: "復", text: due.text, go: due.go, href: due.href }
      : slug
        ? { ja: "続", text: P.resume.replace("{name}", PROGRAM_TEXT[locale][slug]?.name ?? slug), go: P.resumeGo, href: PROGRAM_HREF[slug] ?? PROGRAMS_HREF }
        : { ja: "選", text: P.choose, go: P.chooseGo, href: PROGRAMS_HREF };
  const left = live && acc.state === "user" ? daysLeft(acc.user.settings?.target_exam_date, acc.loadedAt) : null;
  const day = news && new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${news.date}T00:00:00`));
  const messages: Message[] = [
    ...(left === null ? [] : [{ ja: "験", text: (left ? P.examDay : P.examToday).replace("{n}", String(left)), go: P.examDayGo, href: "/exam" }]),
    ...(news ? [{ ja: "報", text: P.news.replace("{date}", day ?? ""), quote: news.title, go: P.newsGo, href: `/practice/reading/library?article=${news.id}` }] : []),
    own ?? { ja: "書", text: P.write, go: P.writeGo, href: "/#jam1" },
    { ja: "試", text: P.exam, go: P.examGo, href: "/exam" },
    { ja: "話", text: P.sensei, go: P.senseiGo, href: "/#sensei" },
  ];
  // Empat salinan yang sama supaya pita menyambung tanpa celah sampai layar 3.400 px. Hanya yang pertama dibaca pembaca layar.
  return (
    <div className={paused ? "lp-promo is-paused" : "lp-promo"} role="region" aria-label={P.label} data-testid="lp-promo">
      <div className="lp-promo-track">
        {[0, 1, 2, 3].map((copy) => (
          <ul key={copy} aria-hidden={copy > 0}>
            <Nose />
            {/* Gerbong salam dan gerbong pesan berselang-seling, supaya setiap bahasa dan setiap pesan cepat terlihat */}
            {CARS.map((c, i) => [
              <li key={c.lang} className="lp-hello" lang={c.lang} translate="no">
                <span>
                  <b>{c.hello[part]}</b> {c.invite}
                </span>
              </li>,
              messages[i] && <Car key={messages[i].ja} m={messages[i]} copy={copy} />,
            ])}
            {messages.slice(CARS.length).map((m) => (
              <Car key={m.ja} m={m} copy={copy} />
            ))}
            <Nose back />
          </ul>
        ))}
      </div>
      <button type="button" onClick={toggle} aria-label={paused ? P.run : P.stop} title={paused ? P.run : P.stop} data-testid="lp-promo-toggle">
        {paused ? <Play className="size-4" fill="currentColor" aria-hidden /> : <Pause className="size-4" fill="currentColor" aria-hidden />}
      </button>
    </div>
  );
}
