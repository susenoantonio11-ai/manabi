"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Pause, Play } from "lucide-react";
import { isFocusPage } from "@/lib/focus-pages";
import { PROGRAM_HREF, PROGRAM_TEXT, type ProgramSlug } from "@/lib/programs";
import { PROGRAMS_HREF } from "@/lib/course-labels";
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

type Message = { ja: string; text: string; go: string; href: string };

/**
 * Pita pengumuman yang bergerak di atas header (docs/143). Isinya hanya hal yang benar di situs ini: tanpa harga, potongan, atau
 * hitung mundur. Pesan pertama mengikuti akun: kartu ulangan, program yang dilanjutkan, atau pilih program. Berhenti saat disorot
 * atau dijeda, dan pilihan jeda diingat di perangkat ini.
 */
export function LandingPromo({ ready, items }: { ready: boolean; items: Notice[] }) {
  const { T, locale } = useLandingText();
  const acc = useLandingAccount();
  const pathname = usePathname();
  const saved = useSyncExternalStore(noSubscribe, readPaused, () => false);
  const [chosen, setChosen] = useState<boolean | null>(null);
  if (isFocusPage(pathname) || /^\/(login|register)$/.test(pathname)) return null;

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

  const data = acc.state === "user" && ready ? acc.data : null; // belum dimuat atau gagal: jangan menebak
  const slug = data?.enrollments.find((e) => e.status === "active")?.program as ProgramSlug | undefined;
  const due = items.find((n) => n.id === "due");
  const own: Message | null = !data
    ? null
    : due
      ? { ja: "復", text: due.text, go: due.go, href: due.href }
      : slug
        ? { ja: "続", text: P.resume.replace("{name}", PROGRAM_TEXT[locale][slug]?.name ?? slug), go: P.resumeGo, href: PROGRAM_HREF[slug] ?? PROGRAMS_HREF }
        : { ja: "選", text: P.choose, go: P.chooseGo, href: PROGRAMS_HREF };
  const messages: Message[] = [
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
                <span>{m.text.split("*").map((x, i) => (i % 2 ? <em key={i}>{x}</em> : x))}</span>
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
