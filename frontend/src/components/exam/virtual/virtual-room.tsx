"use client";

/**
 * Halaman utama Smart Exam Room (/exam), docs/226, design disetujui user 2026-12-31 21:08 WIB. Satu halaman berisi page 1 (ruang ujian)
 * dan page 2 (Question Bank Analytics). Pintu ruang ujian hanya satu, di page 1, dan terkunci selama ada pengaturan yang belum disimpan.
 */
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { useWidePage } from "@/components/class/smart-room/smart-room";
import { ClassBackButton } from "@/components/layout/page-back";
import { PROGRAM_CRUMB, PROGRAMS_HREF } from "@/lib/course-labels";
import { SMART_EXAM_ROOM } from "@/lib/exam-room";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { useArrive } from "@/lib/use-arrive";
import type { RoomData, useExamAccess } from "../use-exam";
import { Bank } from "./bank";
import { Narrow } from "./narrow";
import { Stage } from "./stage";
import { useChecks } from "./use-checks";
import { useDesk, type Asked } from "./use-desk";
import { VIRTUAL_TEXT } from "./virtual-text";
import "./virtual-room.css";

const WIDE = "(min-width: 1200px)";
const subscribe = (cb: () => void) => {
  const m = window.matchMedia(WIDE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

export function VirtualRoom({ asked, access, data }: { asked: Asked; access: ReturnType<typeof useExamAccess>; data: RoomData }) {
  const { locale } = useI18n();
  const { user } = useAuth();
  const V = VIRTUAL_TEXT[locale];
  useWidePage();
  useArrive();
  const desk = useDesk({ asked, access, data, locale });
  const checks = useChecks();
  const wide = useSyncExternalStore(subscribe, () => window.matchMedia(WIDE).matches, () => true);
  const room = useRef<HTMLElement>(null);
  const bank = useRef<HTMLElement>(null);
  const [page, setPage] = useState(0);
  useEffect(() => {
    // Halaman kedua dianggap terbuka saat judulnya melewati tengah layar
    const seen = new IntersectionObserver(([e]) => setPage(e.isIntersecting ? 1 : 0), { rootMargin: "0px 0px -50% 0px" });
    seen.observe(bank.current!);
    return () => seen.disconnect();
  }, []);
  const go = (n: number) => (n ? bank : room).current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  const Room = wide ? Stage : Narrow;
  return (
    <div className="vr" lang={locale} data-testid="exam-room">
      <div className="vr-bar">
        <div className="lp-wrap">
          <ClassBackButton fallback={PROGRAMS_HREF} />
          <nav aria-label="Breadcrumb">
            <Link href={PROGRAM_CRUMB.href}>{V.program}</Link>
            <span aria-hidden>›</span>
            <strong aria-current="page">{SMART_EXAM_ROOM}</strong>
          </nav>
          <div className="vr-pages" role="group" aria-label={SMART_EXAM_ROOM}>
            {V.pages.map((x, i) => (
              <button key={x} type="button" aria-pressed={page === i} onClick={() => go(i)} data-testid={`page-${i + 1}`}>
                <em>{i + 1}</em> {x}
              </button>
            ))}
          </div>
        </div>
      </div>
      <section id="pilih" ref={room} className="vr-one" data-testid="exam-pick">
        <Room V={V} desk={desk} checks={checks} data={data} goBank={() => go(1)} />
      </section>
      <p className="vr-important" role="note" data-testid="not-official">{V.important}</p>
      <section id="bank" ref={bank} className="vr-two" aria-labelledby="vr-bank">
        <Bank V={V} official={user?.role === "admin"} />
      </section>
    </div>
  );
}
