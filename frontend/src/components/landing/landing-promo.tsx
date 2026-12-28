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

type Message = { ja: string; text: string; go: string; href: string; quote?: string };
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
  const due = items.find((n) => n.id === "due");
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
            {messages.map((m) => (
              <li key={m.ja}>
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
            ))}
          </ul>
        ))}
      </div>
      <button type="button" onClick={toggle} aria-label={paused ? P.run : P.stop} title={paused ? P.run : P.stop} data-testid="lp-promo-toggle">
        {paused ? <Play className="size-4" fill="currentColor" aria-hidden /> : <Pause className="size-4" fill="currentColor" aria-hidden />}
      </button>
    </div>
  );
}
