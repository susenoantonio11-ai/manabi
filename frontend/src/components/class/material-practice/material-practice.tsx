"use client";

/**
 * Tab Latihan di semua kelas Smart Classroom (docs/128, desain disetujui user 2026-12-26): latihan hanya tentang materi yang
 * sedang dibuka. Siswa memilih jenis latihan, jumlah soal, pembagian bentuk, asal soal, dan kapan pembahasan muncul, lalu
 * mengerjakannya (practice-run.tsx) dan melihat hasilnya di kertas yang sama (practice-result.tsx).
 *
 * Soal dari semua materi ada di Persiapan Smart Exam Room, bukan di sini. key komponen ini = materinya.
 */
import Link from "next/link";
import { useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { fill } from "@/components/course/jlpt-text";
import { ClassPracticeContext, type VirtualBoard } from "@/components/class/class-lesson";
import { SourceLink } from "@/components/sources/source-link";
import { VoiceSources } from "@/components/sources/voice-sources";
import { PROGRAMS_HREF } from "@/lib/course-labels";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { PROGRAM_TEXT } from "@/lib/programs";
import { sessionSchema, type PracticeSession } from "@/lib/practice-schemas";
import { EXAMS, interleave, MAX_ITEMS, overviewSchema, share, shuffled, SOURCES, sum, totalOf, withShuffledOptions, type Exam, type ExamMode, type LocalMode, type Mix, type Overview, type PracticeMode, type PracticeScope, type ServerMode, type Source, type Stock } from "./practice-model";
import { PracticeRun, type Run, type RunItem } from "./practice-run";
import { Sheet } from "./practice-sheet";
import { useMyExams, usePracticeNotes } from "./practice-store";
import { PRACTICE_TEXT, type PracticeText } from "./practice-text";
import "@/components/exam/full-view.css";
import "./material-practice.css";

const COUNTS = [5, 10, 20];
const PREVIEW = 40;
const NARROW = "(max-width: 820px)";
const watchNarrow = (cb: () => void) => {
  const m = window.matchMedia(NARROW);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

export type Chips = { label: string; all: string[] };
type Props = {
  /** Kunci materi, diawali jenis kelasnya: "grammar:<id>", "kanji:m3-2". */
  material: string;
  /** Nama materi dalam bahasa Jepang (pola, bacaan), ditulis di kertas latihan. Kosong = isi chips. */
  title: string;
  /** Nama latihan di Riwayat Belajar. */
  label: string;
  level: number;
  modes: (PracticeMode | ExamMode)[];
  mode: string;
  onMode: (id: string) => void;
  /** Isi materi yang boleh dipilih sebagian, misalnya sepuluh kanji satu pertemuan. */
  chips?: Chips | null;
  board?: VirtualBoard | null;
  /** Soal Question Bank yang sedang dibuka, untuk Chat dan video pembahasannya. */
  onItem?: (item: RunItem | null) => void;
  /** Halaman tambah soal, hanya untuk akun official. */
  addHref?: string | null;
  /** Latihannya memakai rekaman, jadi tautan sumber suaranya ikut tampil. */
  voices?: boolean;
};

/** Yang boleh dipilih: jumlah tiap bentuk menurut asal soalnya. */
type Supply = { stock: Record<string, Stock>; overview: Overview | null };

export function MaterialPractice(props: Props) {
  const { locale } = useI18n();
  const T = PRACTICE_TEXT[locale];
  const { material } = props;
  const [run, setRun] = useState<Run | null>(null);
  const [chosen, setChosen] = useState<string[] | null>(null);
  const picked = useMemo(() => chosen ?? props.chips?.all ?? null, [chosen, props.chips]);
  const [reload, setReload] = useState(0);
  const { matches } = usePracticeNotes();
  const exams = useMyExams(reload);

  const modes = props.modes.flatMap((m): PracticeMode[] =>
    m.kind === "exam" ? EXAMS.map((exam) => ({ ...m, kind: "server", id: exam, exam, name: T.exams[exam], testId: `${m.testId}-${exam}` })) : [m],
  );
  const locked = (m: PracticeMode) => m.kind === "server" && !!m.exam && !!exams && !exams.includes(m.exam);
  // "exam" = ujian program siswa sendiri. Tanpa program ujian, latihan pertama yang bisa dikerjakan
  const mode = modes.find((m) => m.id === props.mode) ?? (props.mode === "exam" ? modes.find((m) => m.kind === "server" && !locked(m)) : undefined) ?? modes.find((m) => !locked(m)) ?? modes[0];

  // Persediaan soal ujian dihitung server, dan jumlahnya tampil juga di tombol jenis latihan
  const scopeFor = (m: ServerMode) => scopeOf(m, material, props.chips ? picked : null);
  const wanted = JSON.stringify(Object.fromEntries(modes.flatMap((m) => (m.kind === "server" && (!m.exam || exams?.includes(m.exam)) ? [[m.id, scopeFor(m)]] : []))));
  const [found, setFound] = useState<{ key: string; data: Record<string, Overview | null> } | null>(null);
  const asked = `${wanted}|${reload}`;
  useEffect(() => {
    let alive = true;
    const list = Object.entries(JSON.parse(wanted) as Record<string, object>);
    if (!list.length) return;
    void Promise.all(list.map(([id, body]) => api("/practice/material/overview", overviewSchema, { method: "POST", body }).then((d) => [id, d] as const, () => [id, null] as const))).then(
      (rows) => alive && setFound({ key: asked, data: Object.fromEntries(rows) }),
    );
    return () => {
      alive = false;
    };
  }, [wanted, asked]);
  // Hitungan lama tetap tampil selama yang baru dimuat, tetapi latihannya belum bisa dimulai. undefined = belum ada hitungan
  const overviewOf = (m: ServerMode) => (m.exam && exams === null ? null : found?.data[m.id]);
  const stale = found?.key !== asked;

  const itemsOf = useCallback((m: LocalMode) => m.items?.filter((x) => !x.chip || !picked || picked.includes(x.chip)) ?? null, [picked]);
  const supplyOf = (m: PracticeMode): Supply | null | undefined => {
    if (m.kind === "panel") return null;
    if (m.kind === "server") {
      const overview = overviewOf(m);
      return overview && { stock: Object.fromEntries(overview.forms.map((f) => [f.key, f])), overview };
    }
    const items = itemsOf(m);
    return items && { stock: Object.fromEntries(m.forms.map((f) => [f.key, Object.fromEntries(SOURCES.map((s) => [s, items.filter((x) => x.form === f.key && matches(x.id, s)).length])) as Stock])), overview: null };
  };
  const about = (m: PracticeMode) => {
    if (m.kind === "panel") return m.about;
    if (locked(m)) return T.locked;
    const s = supplyOf(m);
    if (s === undefined) return T.loading;
    const n = s ? sum(Object.values(s.stock).map((x) => x.all)) : 0;
    return n ? fill(m.kind === "local" && m.unit ? T.countCard : T.countQuestion, { n }) : T.none;
  };

  const others = modes.filter((m) => m !== mode && !locked(m) && about(m) !== T.none);
  const title = props.title || (picked && picked.length > 4 ? `${picked.slice(0, 4).join("・")}…` : (picked ?? []).join("・"));
  const close = useCallback(() => {
    setRun(null);
    setReload((n) => n + 1);
  }, []);
  if (run)
    return (
      <div className="mpr" data-testid="material-practice">
        <PracticeRun
          key={run.key}
          T={T}
          run={run}
          title={title}
          material={material}
          board={props.board ?? null}
          onItem={props.onItem}
          onClose={close}
          onRedo={
            run.kind === "local"
              ? (ids) => setRun({ ...run, key: `${Date.now()}`, redo: true, items: shuffled(run.items.filter((x) => ids.includes(x.id))).map(withShuffledOptions) })
              : async (ids) => {
                  const session = await startServer(run.scope, props, { redo: ids, feedback: run.feedback });
                  setRun({ ...run, key: session.id, redo: true, session });
                }
          }
        />
      </div>
    );

  return (
    <div className="mpr" data-testid="material-practice">
      <div className="mpr-modes" role="group" aria-label={T.modes} data-count={modes.length}>
        {modes.map((m) => (
          <button key={m.id} type="button" aria-pressed={m === mode} onClick={() => props.onMode(m.id)} data-testid={m.testId}>
            <b>{m.name}</b>
            <span>{about(m)}</span>
          </button>
        ))}
      </div>
      {mode.kind === "panel" ? (
        <div className="mpr-panel">{mode.node}</div>
      ) : mode.kind === "server" && mode.exam && locked(mode) ? (
        <Locked T={T} exam={mode.exam} program={PROGRAM_TEXT[locale][mode.exam].name} others={others.map((m) => ({ id: m.id, name: m.name, about: about(m) }))} onMode={props.onMode} />
      ) : mode.more?.open ? null : (
        <Setup
          key={mode.id}
          T={T}
          {...props}
          title={title}
          mode={mode}
          supply={supplyOf(mode)}
          stale={mode.kind === "server" && stale}
          picked={picked}
          onPicked={setChosen}
          onRetry={() => setReload(reload + 1)}
          others={others.map((m) => ({ id: m.id, label: `${m.name}, ${about(m)}` }))}
          onStart={async (p) => {
            if (mode.kind === "server") {
              const scope = scopeFor(mode);
              const session = await startServer(scope, props, { mix: p.mix, source: p.source, feedback: p.feedback });
              return setRun({ kind: "server", key: session.id, session, scope, feedback: p.feedback, forms: mode.forms, redo: false });
            }
            const items = itemsOf(mode)!;
            const groups = mode.forms.map((f) => shuffled(items.filter((x) => x.form === f.key && matches(x.id, p.source))).slice(0, p.mix[f.key] ?? 0));
            setRun({ kind: "local", key: `${Date.now()}`, mode, items: interleave(groups).map(withShuffledOptions), feedback: mode.unit ? "each" : p.feedback, forms: mode.forms, redo: false });
          }}
          onResume={async (id) => {
            if (mode.kind !== "server") return;
            const session = await api(`/practice/sessions/${id}`, sessionSchema);
            setRun({ kind: "server", key: session.id, session, scope: scopeFor(mode), feedback: session.instant_feedback ? "each" : "end", forms: mode.forms, redo: session.config.redo === true });
          }}
        />
      )}
      {mode.more && (
        <div className="mpr-more">
          <button type="button" className="mpr-link" aria-expanded={mode.more.open} onClick={() => mode.more!.onOpen(!mode.more!.open)} data-testid="practice-more">
            {mode.more.label}
          </button>
          {mode.more.open && mode.more.node}
        </div>
      )}
      <p className="mpr-source">
        <SourceLink newTab /> {props.voices && <VoiceSources newTab />}
      </p>
    </div>
  );
}

/** Menu ujian yang bukan program siswa: tetap bisa dibuka, isinya keterangan dan latihan lain di materi yang sama. */
function Locked({ T, exam, program, others, onMode }: { T: PracticeText; exam: Exam; program: string; others: { id: string; name: string; about: string }[]; onMode: (id: string) => void }) {
  return (
    <div className="mpr-setup is-locked" data-testid={`practice-locked-${exam}`}>
      <div>
        <h2 className="mpr-title">{T.lockedTitle}</h2>
        <p className="mpr-lead">{fill(T.lockedBody, { e: T.exams[exam], p: program })}</p>
        <h3 className="mpr-sub">{T.lockedOther}</h3>
        <ul className="mpr-others">
          {others.map((o) => (
            <li key={o.id}>
              <button type="button" onClick={() => onMode(o.id)}>
                <b>{o.name}</b>
                <span>{o.about}</span>
              </button>
            </li>
          ))}
        </ul>
        <Link href={PROGRAMS_HREF} className="mpr-link" data-testid="practice-programs">
          {T.programs}
        </Link>
      </div>
      <div className="mpr-desk" aria-hidden>
        <div className="mpr-blank" lang="ja">
          <b>{exam.toUpperCase()}</b>
          <ol>
            {Array.from({ length: 15 }, (_, i) => (
              <li key={i} />
            ))}
          </ol>
          <span>対象外</span>
        </div>
      </div>
    </div>
  );
}

const scopeOf = ({ scope: s, exam }: ServerMode, material: string, picked: string[] | null): PracticeScope => ({ ...s, material, ...(exam && { exam }), ...(picked && s.keys ? { keys: picked } : {}) });

const startServer = (scope: PracticeScope, p: Props, more: { mix?: Mix; source?: Source; feedback: "each" | "end"; redo?: string[] }): Promise<PracticeSession> =>
  api("/practice/material/start", sessionSchema, { method: "POST", body: { ...scope, title: p.label.slice(0, 160), level: p.level, ...more } });

type Plan = { mix: Mix; source: Source; feedback: "each" | "end" };

function Setup({ T, title, mode, supply, stale, picked, onPicked, chips, others, onMode, onRetry, onStart, onResume, addHref }: Omit<Props, "mode"> & {
  T: PracticeText;
  mode: ServerMode | LocalMode;
  supply: Supply | null | undefined;
  stale: boolean;
  picked: string[] | null;
  onPicked: (x: string[]) => void;
  others: { id: string; label: string }[];
  onRetry: () => void;
  onStart: (p: Plan) => Promise<void>;
  onResume: (id: string) => Promise<void>;
}) {
  const card = mode.kind === "local" && !!mode.unit;
  const [count, setCount] = useState(10);
  const [custom, setCustom] = useState<Mix | null>(null);
  const [source, setSource] = useState<Source>("all");
  const [feedback, setFeedback] = useState<"each" | "end">("each");
  const [typed, setTyped] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [origin, setOrigin] = useState(false);
  const narrow = useSyncExternalStore(watchNarrow, () => window.matchMedia(NARROW).matches, () => false);
  const [detail, setDetail] = useState(false);
  const [busy, setBusy] = useState<"busy" | "failed" | null>(null);
  const { name } = useContext(ClassPracticeContext);

  if (supply === undefined) return <div className="dk-skeleton mpr-wait" aria-busy="true" aria-label={T.loading} />;
  if (supply === null)
    return (
      <div className="mpr-empty" role="alert">
        <p>{T.failed}</p>
        <button type="button" className="mpr-btn is-line" onClick={onRetry}>
          {T.retry}
        </button>
      </div>
    );

  const of = (s: Source): Mix => Object.fromEntries(mode.forms.map((f) => [f.key, supply.stock[f.key]?.[s] ?? 0]));
  const stock = of(source);
  const max = Math.min(totalOf(stock), MAX_ITEMS);
  const everything = totalOf(of("all"));

  const chipPicker = chips && chips.all.length > 1 && picked && (
    <fieldset className="mpr-field">
      <legend>{chips.label}</legend>
      <div className="mpr-row is-chips">
        {chips.all.map((x) => (
          <button
            key={x}
            type="button"
            className="mpr-pill"
            data-long={x.length > 2 || undefined}
            lang="ja"
            aria-pressed={picked.includes(x)}
            onClick={() => {
              const next = chips.all.filter((y) => (y === x ? !picked.includes(y) : picked.includes(y)));
              if (next.length) onPicked(next);
              setCustom(null);
            }}
            data-testid="practice-chip"
          >
            {x}
          </button>
        ))}
        <button
          type="button"
          className="mpr-pill"
          onClick={() => {
            onPicked(picked.length < chips.all.length ? chips.all : chips.all.slice(0, 1));
            setCustom(null);
          }}
          data-testid="practice-chip-all"
        >
          {picked.length < chips.all.length ? T.pickAll : T.pickOne}
        </button>
      </div>
    </fieldset>
  );

  if (!everything)
    return (
      <div className="mpr-empty" role="status" data-testid={`practice-empty-${mode.id}`}>
        {mode.kind === "server" ? (
          <>
            <h2>
              {T.emptyTitle[0]}
              <span lang="ja">{title}</span>
              {T.emptyTitle[1]}
            </h2>
            <p>{T.emptyBody}</p>
          </>
        ) : (
          <p>{mode.empty ?? T.localEmpty}</p>
        )}
        {chipPicker}
        <div className="mpr-actions">
          {others.map((o) => (
            <button key={o.id} type="button" className="mpr-btn is-line" onClick={() => onMode(o.id)}>
              {o.label}
            </button>
          ))}
        </div>
        {mode.kind === "server" && addHref && (
          <div className="mpr-note">
            <span>
              <b>{T.officialOnly}</b>
              <br />
              {T.officialNote}
            </span>
            <Link href={addHref} className="mpr-btn is-line" data-testid="practice-add">
              {T.add}
            </Link>
          </div>
        )}
      </div>
    );

  const mix = custom && totalOf(custom) && mode.forms.every((f) => (custom[f.key] ?? 0) <= stock[f.key]) ? custom : share(Math.min(count, max), stock);
  const total = totalOf(mix);
  const pick = (n: number) => {
    setCount(n);
    setCustom(null);
    setTyped(null);
    setOver(false);
  };
  const change = (key: string, d: number) => {
    setCustom({ ...mix, [key]: mix[key] + d });
    setCount(total + d);
    setTyped(null);
    setOver(false);
  };
  const order = interleave(mode.forms.map((f, i) => Array.from({ length: mix[f.key] }, () => i)));
  const seconds = total * mode.seconds;
  const amount = fill(card ? T.totalCard : T.total, { n: total });
  const names = card ? T.sourcesCard : T.sources;
  const few = mode.kind === "server" && everything < 5;
  const origins = supply.overview?.origins ?? [];
  const open = supply.overview?.open ?? null;
  const showDetail = detail || !narrow;
  const act = (job: () => Promise<void>) => {
    setBusy("busy");
    // Berhasil = layar ini diganti layar latihan
    job().catch(() => setBusy("failed"));
  };
  return (
    <div className="mpr-setup" data-testid={`practice-setup-${mode.id}`}>
      <div>
        <h2 className="mpr-title" lang="ja">
          {title}
        </h2>
        <p className="mpr-lead" data-testid="practice-lead">
          {mode.kind === "server" ? fill(few ? T.gatheredFew : T.gathered[mode.scope.kind], { n: everything }) : fill(card ? T.cardsMade : T.made, { n: everything })} {mode.note}
        </p>
        {origins.length > 0 && !few && (
          <>
            <button type="button" className="mpr-link" aria-expanded={origin} onClick={() => setOrigin(!origin)} data-testid="practice-origin">
              {origin ? T.originClose : T.origin}
            </button>
            {origin && (
              <ul className="mpr-origins" data-testid="practice-origins">
                {origins.map((o) => (
                  <li key={o.key}>
                    <b>{o.count}</b>
                    <span>
                      {T.origins[o.key][(mode as ServerMode).scope.kind]}
                      {o.sample && (
                        <span className="mpr-jp" lang="ja">
                          {o.sample.before}
                          <mark>{o.sample.hit}</mark>
                          {o.sample.after}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        {open && (
          <div className="mpr-note" data-testid="practice-open">
            <span>{fill(T.resumeNote, { a: open.answered, n: open.total })}</span>
            <button type="button" className="mpr-btn is-line" disabled={busy === "busy"} onClick={() => act(() => onResume(open.session_id))} data-testid="practice-resume">
              {T.resume}
            </button>
          </div>
        )}
        {chipPicker}
        <fieldset className="mpr-field">
          <legend>{card ? T.howManyCards : T.howMany}</legend>
          <div className="mpr-row">
            {[...COUNTS.filter((n) => n < max), max].map((n) => (
              <button key={n} type="button" className="mpr-pill" aria-pressed={!custom && total === n} onClick={() => pick(n)} data-testid={n === max ? "practice-count-all" : `practice-count-${n}`}>
                {n === max ? fill(T.all, { n }) : n}
              </button>
            ))}
          </div>
          <div className="mpr-type">
            <label htmlFor="mpr-count">{T.typeIt}</label>
            <span className="mpr-step">
              <button type="button" aria-label={T.less} disabled={total <= 1} onClick={() => pick(total - 1)}>
                −
              </button>
              <input
                id="mpr-count"
                type="text"
                inputMode="numeric"
                value={typed ?? total}
                onChange={(e) => {
                  const text = e.target.value.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/\D/g, "").slice(0, 4);
                  const n = Number(text);
                  if (!n) return setTyped(text);
                  pick(Math.min(n, max));
                  setOver(n > max);
                }}
                onBlur={() => setTyped(null)}
                data-testid="practice-count"
              />
              <button type="button" aria-label={T.more} disabled={total >= max} onClick={() => pick(total + 1)}>
                +
              </button>
            </span>
            <span aria-live="polite">{over ? fill(T.tooMany, { n: max }) : fill(narrow ? T.outOf : T.outOfLong, { n: max })}</span>
          </div>
        </fieldset>
        {narrow && (
          <button type="button" className="mpr-btn is-line is-wide" aria-expanded={detail} onClick={() => setDetail(!detail)} data-testid="practice-detail">
            {detail ? T.detailClose : T.detail}
          </button>
        )}
        {showDetail && (
          <>
            {mode.forms.length > 1 && (
              <fieldset className="mpr-field">
                <legend>{card ? T.splitCards : T.split}</legend>
                <ul className="mpr-forms">
                  {mode.forms.map((f, i) => (
                    <li key={f.key}>
                      <i className={`mpr-c${i}`} aria-hidden />
                      <span>
                        <b>{f.name}</b>
                        <small>{fill(stock[f.key] ? T.stock : T.stockNone, { d: f.note, n: stock[f.key] })}</small>
                      </span>
                      <span className="mpr-step">
                        <button type="button" aria-label={fill(T.lessOf, { f: f.name })} disabled={mix[f.key] < 1 || total <= 1} onClick={() => change(f.key, -1)}>
                          −
                        </button>
                        <b aria-live="polite" data-testid={`practice-mix-${f.key}`}>
                          {mix[f.key]}
                        </b>
                        <button type="button" aria-label={fill(T.moreOf, { f: f.name })} disabled={mix[f.key] >= stock[f.key] || total >= MAX_ITEMS} onClick={() => change(f.key, 1)} data-testid={`practice-more-${f.key}`}>
                          +
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              </fieldset>
            )}
            <fieldset className="mpr-field">
              <legend>{T.from}</legend>
              <div className="mpr-row">
                {SOURCES.map((s) => {
                  const n = totalOf(of(s));
                  return (
                    <button
                      key={s}
                      type="button"
                      className="mpr-pill"
                      aria-pressed={source === s}
                      disabled={!n && source !== s}
                      onClick={() => {
                        setSource(s);
                        setCustom(null);
                        setOver(false);
                      }}
                      data-testid={`practice-source-${s}`}
                    >
                      {names[s]}, {n}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            {!card && (
              <fieldset className="mpr-field">
                <legend>{T.feedback}</legend>
                <div className="mpr-row">
                  {(["each", "end"] as const).map((x) => (
                    <button key={x} type="button" className="mpr-pill" aria-pressed={feedback === x} onClick={() => setFeedback(x)} data-testid={`practice-feedback-${x}`}>
                      {T[x]}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
          </>
        )}
      </div>
      <div className="mpr-desk">
        <Sheet title={title} name={name} T={T} count={order.length} foot={<><span>{total > PREVIEW ? fill(T.first40, { t: amount }) : amount}</span><b>{seconds < 60 ? T.underMinute : fill(T.minutes, { n: Math.round(seconds / 60) })}</b></>}>
          {order.slice(0, PREVIEW).map((form, i) => (
            <li key={i} className={`mpr-c${form}`}>
              {i + 1}
            </li>
          ))}
        </Sheet>
        <div className="ctb-dock">
          <button type="button" className="mpr-go" disabled={!total || stale || busy === "busy"} onClick={() => act(() => onStart({ mix, source, feedback }))} data-testid="practice-start">
            {fill(card ? T.startCard : T.start, { n: total })}
          </button>
        </div>
        <p className="mpr-small">{mode.kind === "server" ? T.keep : T.keepLocal}</p>
        {busy === "failed" && (
          <p className="mpr-small" role="alert">
            {T.failed}
          </p>
        )}
      </div>
    </div>
  );
}
