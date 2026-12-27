"use client";

/**
 * Jumlah paket dan soal per level (docs/158, diminta user 2026-12-27 17:11 WIB). Angkanya selalu dari server, tidak pernah diketik.
 * Pengunjung hanya menerima level yang dipilih akun official, belum ada = bagian ini tidak tampil.
 */
import { useEffect, useState, type CSSProperties } from "react";
import { z } from "zod";
import { useAuth } from "@/components/auth/auth-provider";
import { fill } from "@/components/course/jlpt-text";
import { api } from "@/lib/api";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import type { ExamCenterText } from "../exam-center-text";
import { EXAM_CLASSES } from "../exam-format";
import type { ExamPromoText } from "./exam-promo-text";

const room = z.enum(["n5", "n4", "n3", "n2", "n1", "jft"]);
const rowsSchema = z.object({ rows: z.array(z.object({ room, packages: z.number(), questions: z.record(z.string(), z.number()), simulations: z.number() })) });
const adminSchema = rowsSchema.extend({ shown: z.array(room) });
type Room = z.infer<typeof room>;
type Rows = z.infer<typeof rowsSchema>["rows"];

const ADMIN = "/admin/site/exam-stock";
/** Lebar penuh kolomnya cukup untuk paket sebanyak ini. Kalau ada level yang lebih banyak, garis di semua level ikut merapat. */
const FULL_ROW = 54;
const same = (a: Room[], b: Room[]) => a.length === b.length && a.every((x) => b.includes(x));

export function ExamStock({ X, T }: { X: ExamPromoText; T: ExamCenterText }) {
  const { locale } = useI18n();
  const { user, status } = useAuth();
  const official = user?.role === "admin";
  const [rows, setRows] = useState<Rows | null>(null);
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState<Room[]>([]);
  const [pick, setPick] = useState<Room[]>([]);
  const [save, setSave] = useState<"idle" | "busy" | "done" | "failed">("idle");
  const S = X.stock;

  useEffect(() => {
    if (status === "loading") return;
    let alive = true;
    const load = official
      ? api(ADMIN, adminSchema).then((r) => {
          if (!alive) return;
          setRows(r.rows);
          setSaved(r.shown);
          setPick(r.shown);
        })
      : api("/site/exam-stock", rowsSchema).then((r) => alive && setRows(r.rows));
    load.catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [official, status]);

  // Pengunjung tidak perlu tahu bagian ini ada sebelum isinya siap
  if (!official && !rows?.length) return null;
  const n = new Intl.NumberFormat(INTL_LOCALE[locale]);
  const most = Math.max(FULL_ROW, ...(rows ?? []).map((r) => r.packages));
  const store = async () => {
    setSave("busy");
    try {
      const r = await api(ADMIN, adminSchema, { method: "PUT", body: { shown: pick } });
      setSaved(r.shown);
      setPick(r.shown);
      setSave("done");
    } catch {
      setSave("failed");
    }
  };
  const changed = !same(pick, saved);
  return (
    <section className="exm-stock" aria-labelledby="exm-t-stock" data-testid="exam-stock">
      <div className="lp-wrap">
        <div className="exm-stock-head">
          <h2 id="exm-t-stock">{S.title}</h2>
          <p className="smr-lead">{S.body}</p>
        </div>
        {official && (
          <div className="exm-official" data-testid="stock-official">
            <p>
              {S.official} {rows && !saved.length && S.none}
              {failed && <span role="alert"> {S.loadFailed}</span>}
              {save === "failed" && <span role="alert"> {S.failed}</span>}
            </p>
            <button type="button" className="smr-cta" disabled={!changed || save === "busy"} onClick={() => void store()} data-testid="stock-save">
              {save === "busy" ? S.saving : changed || save !== "done" ? S.save : S.saved}
            </button>
          </div>
        )}
        {rows && (
          <table>
            <thead>
              <tr>
                <td />
                <th scope="col">{S.packages}</th>
                {EXAM_CLASSES.map((c) => (
                  <th key={c} scope="col">
                    {T.cls[c]}
                  </th>
                ))}
                <th scope="col">{S.sims}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.room} className={official && !pick.includes(r.room) ? "is-off" : undefined} data-testid={`stock-${r.room}`}>
                  <th scope="row">
                    {official && (
                      <input
                        type="checkbox"
                        checked={pick.includes(r.room)}
                        onChange={(e) => {
                          setSave("idle");
                          setPick(e.target.checked ? [...pick, r.room] : pick.filter((x) => x !== r.room));
                        }}
                        aria-label={fill(S.show, { x: r.room.toUpperCase() })}
                      />
                    )}
                    {r.room.toUpperCase()}
                  </th>
                  <td data-label={S.packages}>
                    <b>{n.format(r.packages)}</b>
                    <span aria-hidden>
                      <i style={{ "--n": r.packages, "--of": most } as CSSProperties} />
                    </span>
                  </td>
                  {EXAM_CLASSES.map((c) => (
                    <td key={c} data-label={T.cls[c]}>
                      {n.format(r.questions[c] ?? 0)}
                    </td>
                  ))}
                  <td data-label={S.sims}>
                    {r.simulations ? (
                      <>
                        <b>{fill(S.times, { n: n.format(r.simulations) })}</b> <small>{S.timesNote}</small>
                      </>
                    ) : (
                      <small>{S.soon}</small>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="smr-fine">{S.note}</p>
      </div>
    </section>
  );
}
