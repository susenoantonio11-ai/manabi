"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { DAILY_CONVERSATION_CLASS, GRAMMAR_MASTER_CLASS, KANJI_MASTER_CLASS } from "@/lib/brand-assets";
import { PROGRAM_CRUMB, PROGRAMS_HREF } from "@/lib/course-labels";
import { returnToResult } from "@/lib/exam-return";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";

const k = (key: string) => key as I18nKey;

type NavigationApi = { currentEntry: { index: number } | null; entries: () => { url: string | null }[] };

/**
 * Jarak ke halaman MANABI sebelumnya di riwayat tab, atau 0 bila halaman ini yang pertama. Langkah di halaman yang sama (tab, ruang
 * kelas, pertemuan) dilewati, supaya satu tekanan selalu pindah halaman. Browser tanpa Navigation API memakai alamat asal dokumen.
 */
function stepsBack() {
  const nav = (window as unknown as { navigation?: NavigationApi }).navigation;
  if (!nav?.currentEntry) return window.history.length > 1 && document.referrer.startsWith(window.location.origin) ? -1 : 0;
  const now = nav.currentEntry.index;
  const at = nav.entries().slice(0, now).findLastIndex((x) => x.url && new URL(x.url).pathname !== window.location.pathname);
  return at < 0 ? 0 : at - now;
}

/** Tombol Kembali standar: ke halaman sebelumnya di MANABI, atau ke halaman induk bila dibuka langsung. */
export function ClassBackButton({ fallback, onBack }: { fallback: string; /** Tujuan khusus, mis. dari ruang ke halaman depan kelas. */ onBack?: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  return (
    <button
      type="button"
      className="mcl-back"
      data-testid="class-back"
      onClick={() => {
        if (returnToResult(router.replace)) return;
        if (onBack) return onBack();
        const steps = stepsBack();
        if (steps) window.history.go(steps);
        else router.push(fallback);
      }}
    >
      <ArrowLeft className="size-4" aria-hidden />
      {t(k("classShell.back"))}
    </button>
  );
}

/** text = nama tetap, key = teks yang ikut pilihan bahasa. href ".." = alamat satu tingkat di atas halaman ini. */
type Crumb = { href: string } & ({ text: string } | { key: string });
type Here = { text: string } | { key: string } | "last";
type Place = { at: RegExp; up?: Crumb[]; here: Here };

const PROGRAM: Crumb = { href: PROGRAMS_HREF, text: PROGRAM_CRUMB.label };
const STUDIO: Crumb = { href: "/resources/content-studio", key: "cs.title" };
const BANK: Crumb = { href: "/resources/question-bank", key: "qbw.title" };
const CHOUKAI_ADMIN: Crumb = { href: "/resources/content-studio/choukai", text: "Choukai" };
const CARDS: Crumb = { href: "/cards", key: "hero.cards.title" };

/**
 * Tombol Kembali dan jalur halaman untuk halaman yang tidak memasangnya sendiri (docs/140). Halaman Master Class, kelas, ujian,
 * My Learning, Kurikulum, dan Pilih Program memakai ClassBackButton langsung. Halaman baru: pilih salah satu.
 * Tujuan bila halaman dibuka langsung = jalur terakhir sebelum halaman ini, atau beranda.
 */
const PLACES: Place[] = [
  { at: /^\/library\/kanji\/[^/]+$/, up: [PROGRAM, { href: "/kanji", text: KANJI_MASTER_CLASS }], here: "last" },
  { at: /^\/grammar\/import$/, up: [PROGRAM, { href: "/grammar", text: GRAMMAR_MASTER_CLASS }], here: { key: "gi.import_dokumen_grammar" } },
  { at: /^\/grammar\/import\/[^/]+$/, up: [{ href: "/grammar", text: GRAMMAR_MASTER_CLASS }, { href: "/grammar/import", key: "gi.import_dokumen_grammar" }], here: { key: "gi.review_import_grammar" } },
  { at: /^\/practice\/choukai\/[^/]+\/learn$/, up: [PROGRAM, { href: "/practice/choukai", text: DAILY_CONVERSATION_CLASS }], here: { text: "Learning Mode" } },
  { at: /^\/practice\/choukai\/[^/]+\/exam$/, up: [PROGRAM, { href: "/practice/choukai", text: DAILY_CONVERSATION_CLASS }], here: { text: "Exam Mode" } },
  { at: /^\/practice\/(materials|start|questions)(\/|$)/, up: [PROGRAM], here: { key: "lw.title" } },
  { at: /^\/tutor$/, here: { key: "tutor.title" } },
  { at: /^\/planner$/, here: { key: "planner.title" } },
  { at: /^\/analytics$/, here: { key: "analytics.title" } },
  { at: /^\/settings$/, here: { key: "nav.settings" } },
  { at: /^\/sources$/, here: { key: "pageBack.sources" } },
  { at: /^\/rapor\//, here: { key: "pageBack.report" } },
  { at: /^\/sertifikat\//, here: { key: "pageBack.certificate" } },
  { at: /^\/cards$/, here: { key: "hero.cards.title" } },
  { at: /^\/cards\/study$/, up: [CARDS], here: { key: "cards2.hafalan" } },
  { at: /^\/cards\/(word|kanji)\//, up: [CARDS], here: { key: "pageBack.card" } },
  { at: /^\/media$/, here: { key: "mla.title" } },
  { at: /^\/media\/chokai$/, up: [{ href: "/resources/content-studio/files", key: "hero.media.title" }], here: { key: "media2.import_soal_choukai" } },
  { at: /^\/import$/, here: { key: "imp.title" } },
  { at: /^\/import\/jobs\//, up: [{ href: "/import", key: "imp.title" }], here: { key: "imx.review_hasil_import" } },
  { at: /^\/resources\/page-videos$/, here: { key: "pageVideos.title" } },
  { at: /^\/resources\/question-bank$/, here: { key: "qbw.title" } },
  { at: /^\/resources\/question-bank\/questions\//, up: [BANK], here: { key: "pageBack.question" } },
  { at: /^\/resources\/content-studio$/, here: { key: "cs.title" } },
  { at: /^\/resources\/content-studio\/files$/, up: [STUDIO], here: { key: "hero.media.title" } },
  { at: /^\/resources\/content-studio\/choukai$/, up: [STUDIO], here: { text: "Choukai" } },
  { at: /^\/resources\/content-studio\/choukai\/[^/]+$/, up: [STUDIO, CHOUKAI_ADMIN], here: { key: "pageBack.material" } },
  { at: /^\/resources\/content-studio\/choukai\/[^/]+\/studio$/, up: [CHOUKAI_ADMIN, { href: "..", key: "pageBack.material" }], here: { text: "Choukai Studio" } },
  { at: /^\/resources\/content-studio\/[^/]+$/, up: [STUDIO], here: { key: "pageBack.material" } },
];

const placeOf = (pathname: string) => PLACES.find((p) => p.at.test(pathname));

/** Dipasang sekali di shell aplikasi, di atas judul halaman. */
export function PageBack() {
  const { t } = useI18n();
  const pathname = usePathname();
  const place = placeOf(pathname);
  if (!place) return null;
  const name = (x: Crumb | Exclude<Here, "last">) => ("text" in x ? x.text : t(k(x.key)));
  const up = (place.up ?? [{ href: "/", key: "pageBack.home" }]).map((c) => (c.href === ".." ? { ...c, href: pathname.replace(/\/[^/]+$/, "") } : c));
  return (
    <div className="mnb-page-back mcl-crumbs" data-testid="page-back">
      <ClassBackButton fallback={up[up.length - 1].href} />
      <nav aria-label="Breadcrumb" className="mcl-crumb-list">
        {up.map((c) => (
          <span key={c.href} className="contents">
            <Link href={c.href}>{name(c)}</Link>
            <span aria-hidden>›</span>
          </span>
        ))}
        <strong aria-current="page" lang={place.here === "last" ? "ja" : undefined}>
          {place.here === "last" ? decodeURIComponent(pathname.split("/").pop() ?? "") : name(place.here)}
        </strong>
      </nav>
    </div>
  );
}

/** Untuk layar pengganti (akses ditolak, belum login siswa, gagal memuat) yang tidak menampilkan isi halamannya. */
export function BackIfMissing({ fallback = "/" }: { fallback?: string }) {
  const pathname = usePathname();
  if (placeOf(pathname)) return null;
  return (
    <div className="mcl-crumbs">
      <ClassBackButton fallback={fallback} />
    </div>
  );
}
