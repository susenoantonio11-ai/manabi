"use client";

/** Daftar siswa (docs/172): program, terakhir belajar, dan jumlah hadir bulan ini. Absensi lengkapnya tetap di My Learning. */
import Link from "next/link";
import { useEffect, useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { loadStudents, type StudentRow } from "@/lib/control-room";
import { INTL_LOCALE, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { PROGRAM_TEXT, type ProgramSlug } from "@/lib/programs";
import type { ControlText } from "./control-room-text";
import { Missing } from "./site-switches";

export type StudentFilter = "all" | "day" | "idle" | "none";
const DAY = 24 * 60 * 60 * 1000;
const KEEP: Record<StudentFilter, (x: StudentRow, now: Date) => boolean> = { all: () => true, day: (x, now) => !!x.programs.length && !!x.last_at && now.getTime() - new Date(x.last_at).getTime() < DAY, idle: (x) => x.idle, none: (x) => !x.programs.length };

const bookOf = (id: string) => `/my-learning?siswa=${encodeURIComponent(id)}#absensi`;

export function StudentTable({ T, locale, filter, onFilter, find, onFind }: { T: ControlText; locale: AuthLocale; filter: StudentFilter; onFilter: (f: StudentFilter) => void; find: string; onFind: (text: string) => void }) {
  const S = T.st;
  const intl = INTL_LOCALE[locale];
  const [got, setGot] = useState<{ rows: StudentRow[]; now: Date } | null>();
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let alive = true;
    loadStudents()
      .then((rows) => alive && setGot({ rows, now: new Date() }))
      .catch(() => alive && setGot(null));
    return () => {
      alive = false;
    };
  }, [turn]);

  const word = find.trim().toLowerCase();
  const rows = (got?.rows ?? []).filter((x) => KEEP[filter](x, got!.now) && `${x.name} ${x.student_id ?? ""}`.toLowerCase().includes(word));
  const last = (iso: string | null) => {
    if (!iso || !got) return S.never;
    const at = new Date(iso);
    const t = new Intl.DateTimeFormat(intl, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(at);
    const yesterday = new Date(got.now);
    yesterday.setDate(yesterday.getDate() - 1);
    if (at.toDateString() === got.now.toDateString()) return fill(S.today, { t });
    if (at.toDateString() === yesterday.toDateString()) return fill(S.yesterday, { t });
    return new Intl.DateTimeFormat(intl, { day: "numeric", month: "long", ...(at.getFullYear() !== got.now.getFullYear() && { year: "numeric" }) }).format(at);
  };
  const cols = { ...S.cols, days: fill(S.cols.days, { x: got ? new Intl.DateTimeFormat(intl, { month: "long" }).format(got.now) : "" }) };
  const programs = (x: StudentRow) => x.programs.map((p) => `${PROGRAM_TEXT[locale][p.program as ProgramSlug]?.name ?? p.program}${p.level ? ` ${p.level}` : ""}`).join(", ") || S.noProgram;
  /** Nama, terakhir belajar, dan jumlah hadir membuka absensinya. Akun tanpa ID Siswa belum punya absensi. */
  const to = (x: StudentRow, text: string) => (x.student_id ? <Link href={bookOf(x.student_id)}>{text}</Link> : text);
  return (
    <section id="siswa" className="rk-students lp-wrap" aria-labelledby="rk-students" data-testid="rk-students">
      <div className="rk-head">
        <h2 id="rk-students">{S.title}</h2>
        <div className="rk-pills" role="group" aria-label={S.filter}>
          {(["all", "day", "idle", "none"] as const).map((x) => (
            <button key={x} type="button" aria-pressed={filter === x} onClick={() => onFilter(x)} data-testid={`rk-filter-${x}`}>
              {S[x]}
            </button>
          ))}
        </div>
        <input type="search" aria-label={S.find} placeholder={S.findHint} value={find} onChange={(e) => onFind(e.target.value)} data-testid="rk-find" />
      </div>
      {!got ? (
        <Missing T={T} failed={got === null} onRetry={() => setTurn((n) => n + 1)} />
      ) : (
        <>
          {rows.length > 0 && (
            <div className="mnb-scroll rk-scroll" tabIndex={0} role="region" aria-label={S.list}>
              <table>
                <thead>
                  <tr>
                    {Object.entries(cols).map(([k, name]) => (
                      <th key={k} scope="col">
                        {name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((x) => (
                    <tr key={x.id} data-testid="rk-student">
                      <th scope="row">{to(x, x.name)}</th>
                      <td data-label={cols.id}>{x.student_id ?? S.noId}</td>
                      <td data-label={cols.program}>{programs(x)}</td>
                      <td data-label={cols.last}>{to(x, last(x.last_at))}</td>
                      <td data-label={cols.days}>{to(x, fill(S.days, { n: x.days }))}</td>
                      <td>
                        {x.student_id && (
                          <Link href={bookOf(x.student_id)} aria-label={fill(S.openOf, { x: x.name })}>
                            <span className="rk-only-phone">{cols.book}: </span>
                            {S.open}
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="rk-count" aria-live="polite" data-testid="rk-shown">
            {rows.length ? fill(S.shown, { n: rows.length }) : got.rows.length ? S.noMatch : S.nobody}
          </p>
        </>
      )}
    </section>
  );
}
