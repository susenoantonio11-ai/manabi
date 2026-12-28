"use client";

/**
 * Ruang kendali akun official (docs/172, desain disetujui user 2026-12-28 07:21 WIB). Hanya untuk akun official, siswa memakai My Learning.
 * Semua angka dari server, dan setiap tombol menuju halaman kerjanya, jadi tidak ada persetujuan yang bisa ditekan dari sini.
 */
import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { useWidePage } from "@/components/class/smart-room/smart-room";
import { initials } from "@/components/landing/landing-account";
import { ClassBackButton } from "@/components/layout/page-back";
import { viewAsStudent } from "@/lib/control-room";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { CONTROL_TEXT, type ControlText } from "./control-room-text";
import { LineBoard } from "./line-board";
import { MachineRoom } from "./machine-room";
import { OwnAccount } from "./own-account";
import { SiteSwitches } from "./site-switches";
import { StudentTable, type StudentFilter } from "./student-table";
import "./control-room.css";

const DESKS: { key: Exclude<keyof ControlText["desk"], "title">; ja: string; color: string; href: string }[] = [
  { key: "material", ja: "教", color: "#ffd257", href: "/course/add-material" },
  { key: "video", ja: "動", color: "#ff9e8a", href: "/resources/page-videos" },
  { key: "book", ja: "本", color: "#ffe3a3", href: "/about/kurikulum" },
  { key: "exam", ja: "試", color: "#b9cdf6", href: "/exam" },
  { key: "media", ja: "像", color: "#a9dcc0", href: "/resources/content-studio/files" },
];

export function ControlRoom() {
  const { user } = useAuth();
  const { locale } = useI18n();
  const T = CONTROL_TEXT[locale];
  const [filter, setFilter] = useState<StudentFilter>("all");
  const [find, setFind] = useState("");
  const [error, setError] = useState(false);
  useWidePage();
  return (
    <div className="rk mcl-scope" data-testid="control-room">
      <section className="rk-band" aria-labelledby="rk-title">
        <div className="mcl-crumbs">
          <ClassBackButton fallback="/" />
          <nav aria-label="Breadcrumb" className="mcl-crumb-list">
            <Link href="/">MANABI</Link>
            <span aria-hidden>›</span>
            <strong aria-current="page">{T.crumb}</strong>
          </nav>
        </div>
        <div className="lp-wrap rk-who">
          <span className="rk-face" aria-hidden>
            {initials(user?.display_name ?? "")}
          </span>
          <div>
            <h1 id="rk-title">{T.title}</h1>
            <p>
              <b>{user?.display_name}</b>, {T.role}
            </p>
          </div>
          <div className="rk-view">
            <button type="button" className="rk-btn" onClick={() => viewAsStudent(true).catch(() => setError(true))} data-testid="rk-view">
              {T.asStudent}
            </button>
            {error && <p role="alert">{T.failed}</p>}
          </div>
        </div>
      </section>
      <LineBoard
        T={T}
        locale={locale}
        onStudents={(f, name = "") => {
          setFilter(f);
          setFind(name);
          document.getElementById("siswa")?.scrollIntoView();
        }}
      />
      <div className="lp-wrap rk-two">
        <SiteSwitches T={T} />
        <MachineRoom T={T} locale={locale} />
      </div>
      <StudentTable T={T} locale={locale} filter={filter} onFilter={setFilter} find={find} onFind={setFind} />
      <div className="lp-wrap rk-two is-last">
        <section aria-labelledby="rk-desks">
          <h2 id="rk-desks">{T.desk.title}</h2>
          <ul className="rk-tools">
            {DESKS.map((d) => (
              <li key={d.key}>
                <Link href={d.href}>
                  <span className="rk-tile" style={{ background: d.color }} lang="ja" aria-hidden>
                    {d.ja}
                  </span>
                  {T.desk[d.key]}
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <OwnAccount T={T} />
      </div>
    </div>
  );
}
