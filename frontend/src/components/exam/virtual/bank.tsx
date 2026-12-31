"use client";

/**
 * Page 2 di Smart Exam Room: Question Bank Analytics (docs/158, design baru docs/226). Angkanya selalu dihitung server, tidak pernah
 * diketik, dan hanya level yang dipilih akun official. Belum ada = ditulis jujur. Akun official memilih levelnya di bagian paling bawah.
 */
import { BookOpenCheck, ChartNoAxesCombined, FileQuestionMark, Layers, MonitorPlay } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { fill } from "@/components/course/jlpt-text";
import { api } from "@/lib/api";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import { EXAM_CENTER_TEXT, type ExamCenterText } from "../exam-center-text";
import { EXAM_CLASSES } from "../exam-format";
import { StockChart } from "./stock-chart";
import { STOCK_TEXT, type StockText } from "./stock-text";
import { JA, type VirtualText } from "./virtual-text";

const room = z.enum(["n5", "n4", "n3", "n2", "n1", "jft"]);
const rowSchema = z.object({
  room,
  packages: z.number(),
  questions: z.record(z.string(), z.number()),
  simulations: z.number(),
  added: z.array(z.number()).min(2),
  new: z.array(z.object({ at: z.string(), category: z.string(), count: z.number() })),
});
const stockSchema = z.object({ at: z.string(), rows: z.array(rowSchema) });
const adminSchema = stockSchema.extend({ shown: z.array(room) });
type Room = z.infer<typeof room>;
type Row = z.infer<typeof rowSchema>;

const PUBLIC = "/site/exam-stock";
const ADMIN = "/admin/site/exam-stock";
const EVERY = 30_000;
/** Urutan dan warnanya sudah diperiksa untuk mata buta warna, jangan ditukar. */
const COLORS: Record<string, string> = { kanji: "#3987e5", vocabulary: "#d95926", grammar: "#199e70", reading: "#c98500", listening: "#d55181" };

const add = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const total = (r: Row) => add(EXAM_CLASSES.map((c) => r.questions[c] ?? 0));
const same = (a: Room[], b: Room[]) => a.length === b.length && a.every((x) => b.includes(x));

function ago(at: string, now: string, tag: string, justNow: string) {
  const minutes = Math.floor((Date.parse(now) - Date.parse(at)) / 60_000);
  if (minutes < 2) return justNow;
  const f = new Intl.RelativeTimeFormat(tag, { numeric: "auto" });
  if (minutes < 60) return f.format(-minutes, "minute");
  if (minutes < 1440) return f.format(-Math.floor(minutes / 60), "hour");
  return f.format(-Math.floor(minutes / 1440), "day");
}

/** Angka yang berjalan ke nilai barunya. */
function Count({ value, number }: { value: number; number: Intl.NumberFormat }) {
  const [now, setNow] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const began = performance.now();
    let frame = requestAnimationFrame(function step(t) {
      const p = still ? 1 : Math.min(1, Math.max(0, t - began) / 900);
      from.current = Math.round(start + (value - start) * (1 - (1 - p) ** 3));
      setNow(from.current);
      if (p < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{number.format(now)}</>;
}

/** Page 2 di Smart Exam Room. */
export function Bank({ V, official }: { V: VirtualText; official: boolean }) {
  const { locale } = useI18n();
  const T = EXAM_CENTER_TEXT[locale];
  const S = STOCK_TEXT[locale];
  const [data, setData] = useState<z.infer<typeof stockSchema> | null>(null);
  const [first, setFirst] = useState("");
  const [lost, setLost] = useState(false);
  const [tab, setTab] = useState<Room | "all">("all");

  useEffect(() => {
    let alive = true;
    let begun = false;
    const load = async () => {
      if (document.hidden && begun) return;
      try {
        const r = await api(PUBLIC, stockSchema);
        if (!alive) return;
        setData(r);
        setLost(false);
        if (!begun) setFirst(r.at);
        begun = true;
      } catch {
        if (alive) setLost(true);
      }
    };
    void load();
    const timer = setInterval(() => void load(), EVERY);
    const back = () => void load();
    document.addEventListener("visibilitychange", back);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", back);
    };
  }, []);

  return (
    <div className="lp-wrap" data-testid="exam-stock">
      <header className="vk-title">
        <ChartNoAxesCombined aria-hidden />
        <h2 id="vr-bank">{V.bank}</h2>
        {locale !== "ja" && <span lang="ja">{JA.bank}</span>}
      </header>
      <div className="vk">
        {data?.rows.length ? <Dash {...{ S, T, data, first, lost, tab, setTab }} /> : <p className="vk-none">{lost ? S.loadFailed : data ? V.bankEmpty : S.waiting}</p>}
        {official && <StockSettings S={S} />}
      </div>
    </div>
  );
}

type Stock = z.infer<typeof stockSchema>;
function Dash({ S, T, data, first, lost, tab, setTab }: { S: StockText; T: ExamCenterText; data: Stock; first: string; lost: boolean; tab: Room | "all"; setTab: (x: Room | "all") => void }) {
  const { locale } = useI18n();
  const tag = INTL_LOCALE[locale];
  const n = new Intl.NumberFormat(tag);
  const { rows } = data;
  const open = rows.length === 1 ? rows[0].room : rows.some((r) => r.room === tab) ? tab : "all";
  const mine = open === "all" ? rows : rows.filter((r) => r.room === open);
  const count = add(mine.map(total));
  const added = (mine[0]?.added ?? []).map((_, i) => add(mine.map((r) => r.added[i] ?? 0)));
  const grown = add(added);
  const history = added.map((_, i) => count - add(added.slice(i + 1)));
  const grammar = add(mine.map((r) => r.questions.grammar ?? 0));
  const sims = add(mine.map((r) => r.simulations));
  const most = Math.max(1, ...rows.map(total));
  const mostClass = Math.max(1, ...EXAM_CLASSES.map((c) => mine[0]?.questions[c] ?? 0));
  const news = mine.flatMap((r) => r.new.map((x) => ({ ...x, room: r.room }))).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 4);
  const clock = new Intl.DateTimeFormat(tag, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }).format(new Date(data.at));

  return (
    <>
      <p className={lost ? "vk-live is-lost" : "vk-live"} data-testid="stock-live">
        <i aria-hidden />
        <b>{lost ? S.lost : S.live}</b> {fill(S.updated, { t: clock })}
      </p>
      <div className="vk-tabs" role="group" aria-label={S.level}>
              {[...(rows.length > 1 ? (["all"] as const) : []), ...rows.map((r) => r.room)].map((x) => (
                <button key={x} type="button" aria-pressed={open === x} onClick={() => setTab(x)} data-testid={`stock-tab-${x}`}>
                  {x === "all" ? S.all : x.toUpperCase()}
                </button>
              ))}
            </div>
            <dl className="vk-kpi">
              <div>
                <FileQuestionMark aria-hidden />
                <dt>{S.ready}</dt>
                <dd data-testid="stock-total">
                  <Count value={count} number={n} />
                </dd>
                <dd>
                  {grown > 0 ? (
                    <>
                      <i aria-hidden>▲</i> <b>{n.format(grown)}</b> {S.grown}
                    </>
                  ) : (
                    S.counted
                  )}
                </dd>
              </div>
              <div>
                <Layers aria-hidden />
                <dt>{S.packages}</dt>
                <dd>
                  <Count value={add(mine.map((r) => r.packages))} number={n} />
                </dd>
                <dd>{S.packagesNote}</dd>
              </div>
              <div>
                <MonitorPlay aria-hidden />
                <dt>{S.sims}</dt>
                <dd>{sims ? fill(S.times, { n: n.format(sims) }) : "–"}</dd>
                <dd>{sims ? S.timesNote : S.soon}</dd>
              </div>
              <div>
                <BookOpenCheck aria-hidden />
                <dt>{S.grammar}</dt>
                <dd>
                  <Count value={grammar} number={n} />
                </dd>
                <dd>{fill(S.share, { n: count ? Math.round((grammar / count) * 100) : 0 })}</dd>
              </div>
            </dl>
            <div className="vk-graphs">
              <div>
                <h3>
                  {S.count} <small>{S.days}</small>
                </h3>
                <StockChart values={history} at={new Date(data.at)} label={`${S.count}, ${S.days}: ${n.format(history[0])} → ${n.format(count)}`} today={S.today} number={n} tag={tag} />
              </div>
              <div>
                <h3>{open === "all" ? S.perLevel : fill(S.perClass, { x: open.toUpperCase() })}</h3>
                {open === "all" ? (
                  <>
                    <p className="vk-legend" aria-hidden>
                      {EXAM_CLASSES.map((c) => (
                        <span key={c}>
                          <i style={{ background: COLORS[c] }} />
                          {T.cls[c]}
                        </span>
                      ))}
                    </p>
                    <ul className="vk-bars" data-testid="stock-levels">
                      {rows.map((r) => (
                        <li key={r.room}>
                          <b>{r.room.toUpperCase()}</b>
                          <div aria-hidden>
                            {EXAM_CLASSES.filter((c) => r.questions[c]).map((c) => (
                              <i key={c} title={`${T.cls[c]} ${n.format(r.questions[c])}`} style={{ width: `${(r.questions[c] / most) * 100}%`, background: COLORS[c] }} />
                            ))}
                          </div>
                          <span>{n.format(total(r))}</span>
                          <span className="sr-only">{EXAM_CLASSES.map((c) => `${T.cls[c]} ${n.format(r.questions[c] ?? 0)}`).join(", ")}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <ul className="vk-bars is-class" data-testid="stock-classes">
                    {EXAM_CLASSES.map((c) => (
                      <li key={c}>
                        <b>{T.cls[c]}</b>
                        <div aria-hidden>
                          <i style={{ width: `${((mine[0].questions[c] ?? 0) / mostClass) * 100}%`, background: COLORS[c] }} />
                        </div>
                        <span>{n.format(mine[0].questions[c] ?? 0)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            {news.length > 0 && (
              <div className="vk-news" data-testid="stock-news">
                <h3>
                  {S.fresh}
                  {locale !== "ja" && <span lang="ja">{JA.fresh}</span>}
                </h3>
                <ul>
                  {news.map((x) => (
                    <li key={`${x.room}-${x.category}-${x.at}`} className={Date.parse(x.at) > Date.parse(first) ? "is-new" : undefined}>
                      <b>
                        {x.room.toUpperCase()} {T.cls[x.category as keyof typeof T.cls]}
                      </b>
                      {fill(S.plus, { n: n.format(x.count), t: ago(x.at, data.at, tag, S.now) })}
                    </li>
                  ))}
                </ul>
              </div>
            )}
      <p className="vk-note">{S.note}</p>
    </>
  );
}

/** Hanya akun official: level yang boleh dilihat pengunjung.  */
function StockSettings({ S }: { S: StockText }) {
  const { locale } = useI18n();
  const [rows, setRows] = useState<Row[]>([]);
  const [saved, setSaved] = useState<Room[] | null>(null);
  const [pick, setPick] = useState<Room[]>([]);
  const [state, setState] = useState<"idle" | "busy" | "done" | "failed" | "lost">("idle");

  useEffect(() => {
    let alive = true;
    api(ADMIN, adminSchema).then(
      (r) => {
        if (!alive) return;
        setRows(r.rows);
        setSaved(r.shown);
        setPick(r.shown);
      },
      () => alive && setState("lost"),
    );
    return () => {
      alive = false;
    };
  }, []);

  const n = new Intl.NumberFormat(INTL_LOCALE[locale]);
  const changed = saved !== null && !same(pick, saved);
  const store = async () => {
    setState("busy");
    try {
      const r = await api(ADMIN, adminSchema, { method: "PUT", body: { shown: pick } });
      setSaved(r.shown);
      setPick(r.shown);
      setState("done");
    } catch {
      setState("failed");
    }
  };

  return (
    <section id="analitik" className="vk-official" aria-labelledby="ec-analitik" data-testid="stock-official">
        <h3 id="ec-analitik">{S.officialTitle}</h3>
        <p>
          {S.official} {saved && !saved.length && S.none}
          {state === "lost" && <span role="alert"> {S.loadFailed}</span>}
          {state === "failed" && <span role="alert"> {S.failed}</span>}
        </p>
        <ul>
          {rows.map((r) => (
            <li key={r.room}>
              <label data-testid={`stock-${r.room}`}>
                <input
                  type="checkbox"
                  checked={pick.includes(r.room)}
                  onChange={(e) => {
                    setState("idle");
                    setPick(e.target.checked ? [...pick, r.room] : pick.filter((x) => x !== r.room));
                  }}
                />
                <b>{r.room.toUpperCase()}</b> {n.format(total(r))}
              </label>
            </li>
          ))}
          <li>
            <button type="button" disabled={!changed || state === "busy"} onClick={() => void store()} data-testid="stock-save">
              {state === "busy" ? S.saving : changed || state !== "done" ? S.save : S.saved}
            </button>
          </li>
        </ul>
    </section>
  );
}
