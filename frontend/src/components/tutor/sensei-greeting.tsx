"use client";

/**
 * Sapaan マナビ先生 di samping ikon chatnya (docs/199): empat kalimat Jepang tulisan user keluar satu per satu, lalu diulang
 * setiap 2 menit. Satu untuk semua halaman yang punya ikon chat, termasuk ruang kelas (user 2026-12-30 06:58 WIB).
 */
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { GUIDE_TEXT, senseiGreeting } from "./sensei-float-text";
import { askLive } from "./sensei-live";
import "./sensei-greeting.css";

const GREET_KEY = "manabi.guide.greeted";
/** Lama setiap kalimat tampil, dan kalimat terakhir yang ditinggal lebih lama. */
const LINE_MS = 2800;
const LAST_MS = 9000;
/** Dihitung dari kalimat pertama ke kalimat pertama berikutnya (user 2026-12-29 08:20 WIB). */
const REPEAT_MS = 120_000;
// Di luar komponen: jaraknya dihitung lintas halaman, jadi pindah halaman tidak memulai sapaan dari awal
let greetedAt: number | null = null;
let stopped = false;

/** Ditutup atau chatnya dibuka: tidak menyapa lagi selama tab ini terbuka. */
export function stopGreeting() {
  stopped = true;
  try {
    window.sessionStorage.setItem(GREET_KEY, "1");
  } catch {
    // penyimpanan diblokir: berlaku sampai halaman dimuat ulang
  }
}

function isStopped() {
  try {
    return stopped || window.sessionStorage.getItem(GREET_KEY) !== null;
  } catch {
    return stopped;
  }
}

/** Dipasang hanya selama chatnya tertutup. hush = jangan menyapa dulu, delay = jeda setelah halaman atau suaranya selesai. */
export function SenseiGreeting({ onOpen, hush = false, delay = 1200 }: { onOpen: () => void; hush?: boolean; delay?: number }) {
  const { locale } = useI18n();
  const [lines, setLines] = useState<string[]>([]);
  const [line, setLine] = useState(-1);
  const [again, setAgain] = useState(false);
  const [held, setHeld] = useState(false);
  const shown = hush ? undefined : lines[line];
  const quiet = line < 0;

  // Next menyimpan halaman yang ditinggalkan: sapaan yang terpotong tidak dilanjutkan saat kembali
  useEffect(
    () => () => {
      setLine(-1);
      setHeld(false);
    },
    [],
  );

  useEffect(() => {
    if (hush || !quiet || isStopped()) return;
    let id = 0;
    let alive = true;
    void askLive().then((on) => {
      if (!on || !alive) return;
      const wait = greetedAt === null ? 0 : greetedAt + REPEAT_MS - performance.now();
      id = window.setTimeout(() => {
        setAgain(greetedAt !== null);
        greetedAt = performance.now();
        setLines(senseiGreeting(new Date().getHours()));
        setLine(0);
      }, Math.max(delay, wait));
    });
    return () => {
      alive = false;
      window.clearTimeout(id);
    };
  }, [hush, quiet, delay]);

  // Kalimat berikutnya. Berhenti selama disorot atau difokuskan supaya sempat dibaca, dan putaran yang terpotong suara selesai.
  useEffect(() => {
    if (quiet || (held && !hush)) return;
    const last = line === lines.length - 1;
    const id = window.setTimeout(
      () => {
        setHeld(false);
        setLine(last || hush ? -1 : line + 1);
      },
      hush ? 0 : last ? LAST_MS : LINE_MS,
    );
    return () => window.clearTimeout(id);
  }, [quiet, line, lines, held, hush]);

  return (
    // Pembaca layar hanya membacakan putaran pertama, supaya tidak menyela setiap 2 menit
    <div className="snf-say" aria-live={again ? "off" : "polite"}>
      {shown && (
        <p
          key={line}
          className="snf-hello"
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
          data-testid="sensei-greeting"
        >
          <button type="button" onClick={onOpen} lang="ja">
            {shown}
          </button>
          <button
            type="button"
            className="snf-x"
            onClick={() => {
              stopGreeting();
              setLine(-1);
              setHeld(false);
            }}
            aria-label={GUIDE_TEXT[locale].closeHello}
          >
            <X className="size-4" aria-hidden />
          </button>
        </p>
      )}
    </div>
  );
}
