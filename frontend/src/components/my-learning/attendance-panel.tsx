"use client";

/**
 * Panel Absensi (diminta user 2026-12-26, docs/136): ringkasannya selalu terlihat, diklik membuka database absensi dengan hari,
 * tanggal, jam mulai, jam selesai, lama, dan kegiatannya. Akun official bisa membuka absensi setiap siswa.
 */
import { ChevronDown, Download } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { fill } from "@/components/course/jlpt-text";
import { api } from "@/lib/api";
import { INTL_LOCALE, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { attendanceSchema, formatDay, studentListSchema, type Attendance, type AttendanceDay } from "@/lib/my-learning";
import type { MyLearningText } from "./text";

const PAGE = 31;
type Loaded = Attendance | null | undefined;

/** undefined = dimuat, null = gagal. */
export function useAttendance(studentId: string | null, turn: number): Loaded {
  const key = `${studentId ?? ""} ${turn}`;
  const [got, setGot] = useState<{ key: string; data: Attendance | null }>();
  useEffect(() => {
    let alive = true;
    api(studentId ? `/my-learning/students/${encodeURIComponent(studentId)}/attendance` : "/my-learning/attendance", attendanceSchema)
      .catch(() => null)
      .then((data) => alive && setGot({ key, data }));
    return () => {
      alive = false;
    };
  }, [studentId, key]);
  return got?.key === key ? got.data : undefined;
}

export const clock = (iso: string, zone: string, intl: string) => new Intl.DateTimeFormat(intl, { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));

/** Teks yang diawali tanda rumus diberi petik supaya Excel tidak menjalankannya. */
const cell = (v: string) => `"${(/^[=+\-@\t]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;

function StudentPick({ T, value, onPick }: { T: MyLearningText; value: string | null; onPick: (id: string | null) => void }) {
  const [list, setList] = useState<{ name: string; student_id: string | null }[]>([]);
  useEffect(() => {
    let alive = true;
    api("/my-learning/students", studentListSchema)
      .then((x) => alive && setList(x))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return (
    <label>
      {T.att.student}
      <select value={value ?? ""} onChange={(e) => onPick(e.target.value || null)} data-testid="att-student">
        <option value="">{T.att.me}</option>
        {list.map(
          (s) =>
            s.student_id && (
              <option key={s.student_id} value={s.student_id}>
                {s.name}, {s.student_id}
              </option>
            ),
        )}
      </select>
    </label>
  );
}

export function AttendancePanel({ T, locale, mine, month, open, onOpen, onRetry }: { T: MyLearningText; locale: AuthLocale; mine: Loaded; month: number; open: boolean; onOpen: (v: boolean) => void; onRetry: () => void }) {
  const { user } = useAuth();
  const A = T.att;
  const intl = INTL_LOCALE[locale];
  const [student, setStudent] = useState<string | null>(null);
  const today = mine?.days.find((d) => d.date === mine.today && d.visits.length);
  return (
    <section className="ml-att" id="absensi" aria-labelledby="ml-att-title" data-testid="att-panel">
      <h2 id="ml-att-title">
        <button type="button" aria-expanded={open} aria-controls="ml-att-db" onClick={() => onOpen(!open)} data-testid="att-open">
          <span className="ml-att-name">
            <b className="jh-serif">{A.title}</b>
            {locale !== "ja" && <span lang="ja">出席簿</span>}
          </span>
          <span className="ml-att-go">
            {open ? A.shut : A.open}
            <ChevronDown aria-hidden />
          </span>
        </button>
      </h2>
      {mine ? (
        <dl>
          <div>
            <dt>{A.today}</dt>
            <dd data-testid="att-today">{today ? fill(A.todayTime, { a: clock(today.visits[0].start, mine.timezone, intl), b: clock(today.visits.at(-1)!.end, mine.timezone, intl) }) : A.notYet}</dd>
          </div>
          <div>
            <dt>{A.month}</dt>
            <dd>{fill(A.days, { n: month })}</dd>
          </div>
          <div>
            <dt>{A.all}</dt>
            <dd>{fill(A.days, { n: mine.present })}</dd>
          </div>
          <div>
            <dt>{A.rate}</dt>
            <dd>
              {mine.planned ? `${Math.round((mine.attended * 100) / mine.planned)}%` : <small>{A.noPlan}</small>}
              {mine.planned > 0 && <small>{fill(A.rateNote, { a: mine.attended, b: mine.planned })}</small>}
            </dd>
          </div>
        </dl>
      ) : (
        <p className="ml-att-body">{mine === null ? A.failed : A.body}</p>
      )}
      {open && (
        <div id="ml-att-db" className="ml-db" data-testid="att-db">
          {user?.role === "admin" && <StudentPick T={T} value={student} onPick={setStudent} />}
          {student ? <OtherStudent key={student} id={student} T={T} intl={intl} /> : <Records data={mine} T={T} intl={intl} onRetry={onRetry} />}
        </div>
      )}
    </section>
  );
}

function OtherStudent({ id, T, intl }: { id: string; T: MyLearningText; intl: string }) {
  const [turn, setTurn] = useState(0);
  return <Records data={useAttendance(id, turn)} T={T} intl={intl} onRetry={() => setTurn((n) => n + 1)} />;
}

function Records({ data, T, intl, onRetry }: { data: Loaded; T: MyLearningText; intl: string; onRetry: () => void }) {
  const A = T.att;
  const [month, setMonth] = useState("");
  const [status, setStatus] = useState<"all" | "present" | "absent">("all");
  const [limit, setLimit] = useState(PAGE);
  const months = useMemo(() => [...new Set((data?.days ?? []).map((d) => d.date.slice(0, 7)))], [data]);
  if (data === undefined) return <p role="status">{T.loading}</p>;
  if (data === null)
    return (
      <p role="alert">
        {A.failed}{" "}
        <button type="button" className="ml-link" onClick={onRetry}>
          {T.retry}
        </button>
      </p>
    );
  const days = data.days.filter((d) => (!month || d.date.startsWith(month)) && (status === "all" || d.status === status));
  const present = days.filter((d) => d.status === "present");
  const weekday = (d: AttendanceDay) => formatDay(d.date, intl, { weekday: "long" });
  const length = (n: number) => (n ? fill(A.minutes, { n }) : A.under);
  const minutes = present.reduce((n, d) => n + d.minutes, 0);
  const at = (iso: string) => clock(iso, data.timezone, intl);
  const doing = (d: AttendanceDay, i: number) => [...d.visits[i].activities.map((a) => A.act[a]), ...(i === 0 && d.answered ? [fill(A.answered, { n: d.answered })] : [])].join(", ");

  const download = () => {
    const rows = [
      [A.student, data.student.name, data.student.student_id ?? ""],
      A.cols,
      ...days.flatMap((d) =>
        d.visits.length
          ? d.visits.map((v, i) => [weekday(d), d.date, at(v.start), at(v.end), length(v.minutes), doing(d, i), A.present])
          : [[weekday(d), d.date, "", "", "", "", A.absent]],
      ),
    ];
    const url = URL.createObjectURL(new Blob([`\uFEFF${rows.map((r) => r.map(cell).join(";")).join("\r\n")}`], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `absensi-${data.student.student_id ?? "manabi"}-${month || data.today}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (!data.days.length) return <p>{A.none}</p>;
  return (
    <>
      <div className="ml-db-bar">
        <label>
          {A.monthFilter}
          <select value={month} onChange={(e) => (setMonth(e.target.value), setLimit(PAGE))} data-testid="att-month">
            <option value="">{A.allMonths}</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {formatDay(m, intl, { month: "long", year: "numeric" })}
              </option>
            ))}
          </select>
        </label>
        <div className="ml-pick" role="group" aria-label={A.status}>
          {(["all", "present", "absent"] as const).map((s) => (
            <button key={s} type="button" aria-pressed={status === s} onClick={() => (setStatus(s), setLimit(PAGE))} data-testid={`att-${s}`}>
              {A.statuses[s]}
            </button>
          ))}
        </div>
        <button type="button" className="ml-btn" onClick={download} disabled={!days.length} data-testid="att-csv">
          <Download aria-hidden /> {A.csv}
        </button>
      </div>
      <p className="ml-db-sum" data-testid="att-sum">
        <b>{data.student.name}</b>
        {data.student.student_id && <span>{data.student.student_id}</span>}
        <span>{fill(A.total, { n: present.length, t: fill(T.days.time, { h: Math.floor(minutes / 60), m: minutes % 60 }) })}</span>
      </p>
      {days.length ? (
        <table className="ml-table" data-testid="att-table">
          <thead>
            <tr>
              {A.cols.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          {days.slice(0, limit).map((d) => (
            <tbody key={d.date} className={d.status === "absent" ? "is-absent" : undefined}>
              {(d.visits.length ? d.visits : [null]).map((v, i) => (
                <tr key={i}>
                  {i === 0 && (
                    <>
                      <th scope="rowgroup" rowSpan={Math.max(1, d.visits.length)} className="is-day">
                        {weekday(d)}
                      </th>
                      <td rowSpan={Math.max(1, d.visits.length)} className="is-date">
                        {formatDay(d.date, intl, { day: "numeric", month: "long", year: "numeric" })}
                      </td>
                    </>
                  )}
                  {v ? (
                    <>
                      <td className="is-start" data-label={A.cols[2]}>
                        {at(v.start)}
                      </td>
                      <td className="is-end" data-label={A.cols[3]}>
                        {at(v.end)}
                      </td>
                      <td className="is-long">{length(v.minutes)}</td>
                      <td className="is-act">{doing(d, i)}</td>
                    </>
                  ) : (
                    <td colSpan={4} className="is-act">
                      <span className="sr-only">{T.days.nothing}</span>
                    </td>
                  )}
                  {i === 0 && (
                    <td rowSpan={Math.max(1, d.visits.length)} className="is-status">
                      <span>
                        <i aria-hidden />
                        {d.status === "present" ? A.present : A.absent}
                      </span>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      ) : (
        <p>{A.empty}</p>
      )}
      {days.length > limit && (
        <button type="button" className="ml-btn" onClick={() => setLimit((n) => n + PAGE)} data-testid="att-more">
          {A.more}
        </button>
      )}
      <p className="ml-note">{fill(A.rule, { z: data.timezone })}</p>
    </>
  );
}
