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

export type StudentFilter = "all" | "idle" | "none";
const KEEP: Record<StudentFilter, (x: StudentRow) => boolean> = { all: () => true, idle: (x) => x.idle, none: (x) => !x.programs.length };

export function StudentTable({ T, locale, filter, onFilter }: { T: ControlText; locale: AuthLocale; filter: StudentFilter; onFilter: (f: StudentFilter) => void }) {
  const S = T.st;
  const intl = INTL_LOCALE[locale];
  const [got, setGot] = useState<{ rows: StudentRow[]; now: Date } | null>();
  const [turn, setTurn] = useState(0);
  const [find, setFind] = useState("");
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
  const rows = (got?.rows ?? []).filter((x) => KEEP[filter](x) && `${x.name} ${x.student_id ?? ""}`.toLowerCase().includes(word));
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
  return (
    <section id="siswa" className="rk-students lp-wrap" aria-labelledby="rk-students" data-testid="rk-students">
      <div className="rk-head">
        <h2 id="rk-students">{S.title}</h2>
        <div className="rk-pills" role="group" aria-label={S.filter}>
          {(["all", "idle", "none"] as const).map((x) => (
            <button key={x} type="button" aria-pressed={filter === x} onClick={() => onFilter(x)} data-testid={`rk-filter-${x}`}>
              {S[x]}
            </button>
          ))}
        </div>
        <input type="search" aria-label={S.find} placeholder={S.findHint} value={find} onChange={(e) => setFind(e.target.value)} data-testid="rk-find" />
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
                      <th scope="row">{x.name}</th>
                      <td data-label={cols.id}>{x.student_id ?? S.noId}</td>
                      <td data-label={cols.program}>{programs(x)}</td>
                      <td data-label={cols.last}>{last(x.last_at)}</td>
                      <td data-label={cols.days}>{fill(S.days, { n: x.days })}</td>
                      <td>
                        {x.student_id && (
                          <Link href={`/my-learning?siswa=${encodeURIComponent(x.student_id)}#absensi`} aria-label={fill(S.openOf, { x: x.name })}>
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
