"use client";

/**
 * Pembahasan Sensei di halaman Add Material (docs/60): pilih materi, buat naskah dengan AI, tinjau, edit, setujui.
 * Khusus guru/official/admin: halaman ini di balik AdminGate dan semua endpoint /admin/explainers memakai AdminUser,
 * jadi siswa ditolak 403 walau memanggil API langsung. Siswa hanya menerima naskah yang sudah disetujui.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Eye, FileText, Loader2, Lock, PenLine, RotateCcw, Save, Search, Trash2, XCircle } from "lucide-react";
import { ExplainerPlayer, type PlayerVoice } from "@/components/class/explainer-player";
import { ExplainerVideoStudio } from "@/components/class/explainer-video-studio";
import { LevelPick } from "@/components/class/level-pick";
import { LessonPattern, type PatternProgram, type PatternResolve } from "@/components/class/lesson-pattern";
import { TipBox } from "@/components/class/material-desk/tip-card";
import type { DeskText } from "@/components/class/material-desk/desk-text";
import { Pick, Rule } from "@/components/class/material-desk/parts";
import type { VideoWay } from "@/components/class/video-desk";
import { MaterialPick } from "@/components/class/material-pick";
import { useCurriculumInfo } from "@/components/about/curriculum-api";
import { grammarBookOf } from "@/components/about/curriculum-data";
import { classGroups } from "@/components/grammar/grammar-eco-data";
import { api } from "@/lib/api";
import {
  EXPLAIN_LANGS,
  EXPLAIN_MODES,
  audioProgressSchema,
  codeLessons,
  explainPreviewSchema,
  explainerAdminSchema,
  explainerItemsSchema,
  introLessonKey,
  jftLessonKey,
  playable,
  type CodeLesson,
  type ExplainLang,
  type ExplainMode,
  type ExplainScene,
  type ExplainSource,
  type ExplainerAdmin,
  type ExplainerItem,
} from "@/lib/explainers";
import { JftShare } from "@/components/class/jft-share";
import { videoStates, type ExplainerVideoItem, type VideoMark } from "@/lib/explainer-videos";
import { grammarItemSchema, type GrammarItem } from "@/lib/grammar-schemas";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { PROGRAMS, type Destination } from "@/lib/material-destinations";
import { MATERIAL_CODES, MATERIAL_JA, PROGRAM_KINDS, kindOfKey, materialCode, type MaterialKind } from "@/lib/material-types";
import { questionListSchema, type QuestionListItem } from "@/lib/question-schemas";
import { SenseiVoice, serverVoiceStatus, type ServerVoiceStatus } from "@/lib/sensei-voice";
import { z } from "zod";

const k = (key: string) => key as I18nKey;
type Program = Destination["program"];
/** Program materi yang dibuka. Berita, bacaan, dan soal Question Bank hanya ada di program JLPT. */
const programOf = (key: string | null, dest: Destination): Program => {
  if (key?.startsWith("lesson:intro-")) return "foundation";
  if (key?.startsWith("lesson:jft-")) return "jft";
  if (key && /^(question|choukai|passage|article|vocab):/.test(key)) return "jlpt";
  return key && dest.program === "foundation" && !key.startsWith("topic:") ? "jlpt" : dest.program;
};
/** Pilihan pola: in_class = ada di roadmap kelas Grammar level ini, item null = nama pola dari katalog JLPT yang materinya belum dibuat (docs/80). */
const choiceList = z.array(z.object({ pattern: z.string(), row: z.string(), item: grammarItemSchema.nullable(), in_class: z.boolean() }));
type PatternChoice = z.infer<typeof choiceList>[number];
const adminList = z.array(explainerAdminSchema);
const msg = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

/** Materi awal: dari halaman kelas (?explain=) atau dari tujuan kelas yang sedang dipilih. */
function initialKey(param: string | null, dest: Destination): string | null {
  if (param) return param;
  if (dest.program === "foundation" && dest.lesson) return introLessonKey(dest.lesson);
  if (dest.program === "jft" && dest.lesson) return jftLessonKey(dest.cls, dest.lesson);
  return null;
}
/** Jenis awal: dari kuncinya, dari ?type=, atau dari kelas asal. */
const kindOf = (key: string | null, type: string | null, dest: Destination): MaterialKind =>
  (key ? kindOfKey(key, type) : null) ?? (type as MaterialKind | null) ?? (dest.subject === "auto" ? "grammar" : (dest.subject as MaterialKind));

export function ExplainerStudio({ T, dest, explainKey, explainType }: { T: DeskText; dest: Destination; explainKey: string | null; /** ?type=, jenis materi yang ditulis guru. */ explainType: string | null }) {
  const { t } = useI18n();
  const tx = useCallback((key: string, vars?: Record<string, string | number>) => t(k(`explainer.${key}`), vars), [t]);
  const [key, setKey] = useState<string | null>(() => initialKey(explainKey, dest));
  const [program, setProgram] = useState<Program>(() => programOf(initialKey(explainKey, dest), dest));
  const [kind, setKind] = useState<MaterialKind>(() => {
    const first = kindOf(initialKey(explainKey, dest), explainType, dest);
    return PROGRAM_KINDS[program].includes(first) ? first : PROGRAM_KINDS[program][0];
  });
  /** Jenis bacaan, jenis soal dengar, atau situasi. Berlaku di kedua kartu seperti pilihan lain. */
  const [category, setCategory] = useState<string | null>(null);
  const [level, setLevel] = useState(dest.level ?? (dest.program === "jft" ? 4 : 5));
  /** Nama pola yang dipilih dari katalog dan belum ada di database, berlaku di kedua kartu. */
  const [fresh, setFresh] = useState<string | null>(null);
  const [request, setRequest] = useState("");
  const lessons = useMemo(() => codeLessons(), []);
  const material = lessons.find((x) => x.key === key)?.material;
  const [source, setSource] = useState<{ key: string; source?: ExplainSource; warnings: string[]; error?: string } | null>(null);
  const [modes, setModes] = useState<ExplainMode[]>(["quick"]);
  const [minutes, setMinutes] = useState(3);
  const [items, setItems] = useState<ExplainerItem[] | null>(null);
  const [videos, setVideos] = useState<ExplainerVideoItem[] | null>(null);
  /** Materi yang sudah punya video avatar ditandai di pemilih kedua kartu (docs/96). */
  const mark = useMemo<VideoMark>(() => {
    const state = videoStates(videos ?? []);
    return (key, label) => {
      const s = state.get(key);
      return s ? `${s === "approved" ? "▶\uFE0E " : ""}${label} · ${tx(`video.has.${s}`)}` : label;
    };
  }, [videos, tx]);
  const [current, setCurrent] = useState<ExplainerAdmin | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  /** Cara membuatnya: video avatar otomatis, unggah video, atau papan bersuara tanpa avatar. */
  const [way, setWay] = useState<VideoWay>("auto");
  /** Naskah papan bersuara sedang dibuka di ruang tinjauan. */
  const [opened, setOpened] = useState(false);

  const refresh = useCallback(
    () =>
      api("/admin/explainers", explainerItemsSchema)
        .then(setItems)
        .catch((e) => setNotice({ tone: "error", text: msg(e, "") })),
    [],
  );
  useEffect(() => void refresh(), [refresh]);

  // Materi yang masih kosong dilengkapi AI saat naskah ditulis, jadi kartunya dibaca ulang sesudahnya
  const pending = items?.some((x) => x.status === "generating") ?? false;
  const [filled, setFilled] = useState(0);
  useEffect(() => {
    if (!key) return;
    let alive = true;
    api("/admin/explainers/source", explainPreviewSchema, { method: "POST", body: { key, material } })
      .then((d) => alive && setSource({ key, source: d.source, warnings: d.warnings }))
      .catch((e) => alive && setSource({ key, warnings: [], error: msg(e, "") }));
    return () => {
      alive = false;
    };
  }, [key, material, pending, filled]);

  // Selama AI menulis, status dibaca ulang dari backend (tanpa angka progres karangan)
  const currentId = current?.id;
  const currentPending = current?.status === "generating";
  useEffect(() => {
    if (!pending && !currentPending) return;
    const id = window.setInterval(() => {
      void refresh();
      if (currentId && currentPending) void api(`/admin/explainers/${currentId}`, explainerAdminSchema).then(setCurrent).catch(() => undefined);
    }, 4000);
    return () => window.clearInterval(id);
  }, [pending, currentId, currentPending, refresh]);

  const open = async (id: string) => {
    setNotice(null);
    try {
      setCurrent(await api(`/admin/explainers/${id}`, explainerAdminSchema));
      setOpened(true);
    } catch (e) {
      setNotice({ tone: "error", text: msg(e, tx("failed")) });
    }
  };

  /** Pola yang masih ditulis di tiap kartu. Menekan tombol proses menyimpannya dulu, jadi tidak ada tombol yang diam. */
  const typing = useRef<Record<string, PatternResolve | null>>({});
  const register = useCallback((id: string, resolve: PatternResolve | null) => {
    typing.current[id] = resolve;
  }, []);
  const ensure = async (id: "exs" | "exv"): Promise<{ key: string; material?: typeof material }> => {
    const saved = await typing.current[id]?.();
    if (saved) return { key: saved };
    if (!key) throw new Error(tx("pickFirst"));
    if (src?.error && id === "exs") throw new Error(src.error);
    return { key, material };
  };

  /** Buka materi pola dari tinjauan video, supaya isi yang ditulis AI bisa diperiksa. */
  const showPattern = (id: string, n: number, p: PatternProgram) => {
    setProgram(p);
    setKind("grammar");
    setLevel(n);
    setKey(id);
    setFresh(null);
  };

  const generate = async () => {
    if (!modes.length) return;
    setBusy("generate");
    setNotice(null);
    try {
      const use = await ensure("exs");
      const rows = await api("/admin/explainers", adminList, { method: "POST", body: { ...use, modes, minutes, request: request.trim() } });
      setCurrent(rows[0]);
      setOpened(true);
      setNotice({ tone: "ok", text: tx("generating") });
      await refresh();
    } catch (e) {
      setNotice({ tone: "error", text: msg(e, tx("failed")) });
    } finally {
      setBusy(null);
    }
  };

  const act = async (what: "approve" | "reject" | "save", body?: { note?: string; scenes?: ExplainScene[]; publish?: boolean }) => {
    if (!current) return;
    setBusy(what);
    setNotice(null);
    try {
      const path = `/admin/explainers/${current.id}`;
      const d = await api(what === "save" ? path : `${path}/${what}`, explainerAdminSchema, { method: what === "save" ? "PATCH" : "POST", body });
      setCurrent(d);
      setNotice({ tone: "ok", text: tx(what === "save" && d.status === "approved" ? "saveLiveDone" : `${what}Done`) });
      await refresh();
    } catch (e) {
      setNotice({ tone: "error", text: msg(e, tx("failed")) });
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!current) return;
    setBusy("delete");
    try {
      await api(`/admin/explainers/${current.id}`, null, { method: "DELETE" });
      setCurrent(null);
      setOpened(false);
      await refresh();
    } catch (e) {
      setNotice({ tone: "error", text: msg(e, tx("failed")) });
    } finally {
      setBusy(null);
    }
  };

  const src = source && source.key === key ? source : null;
  const classLessons = lessons.filter((l) => l.kind === kind && programOf(l.key, dest) === program);
  /** Pemilih yang sama untuk semua cara. exs = papan bersuara, exv = video Sensei (materi boleh dilengkapi dari ucapan video). */
  const id = way === "board" ? "exs" : "exv";
  const chooseProgram = (p: Program) => {
    setProgram(p);
    if (!PROGRAM_KINDS[p].includes(kind)) {
      setKind(PROGRAM_KINDS[p][0]);
      setCategory(null);
    }
    if (p === "jft" && level < 4) setLevel(4);
    setKey(null);
    setFresh(null);
  };
  const chooseKind = (x: MaterialKind) => {
    setKind(x);
    setKey(null);
    setCategory(null);
    setFresh(null);
  };
  const picker = (
    <>
      <Rule title={tx("program")}>
        <Pick label={tx("program")} options={PROGRAMS.map((p) => p.id)} value={program} text={(p) => PROGRAMS.find((x) => x.id === p)?.label} onPick={chooseProgram} className="is-long" testId="desk-program" />
      </Rule>
      <Rule title={tx("sourceType")}>
        <div className="t-tp" role="group" aria-label={tx("sourceType")}>
          {PROGRAM_KINDS[program].map((x) => (
            <button key={x} type="button" aria-pressed={kind === x} onClick={() => chooseKind(x)} data-testid={`desk-kind-${x}`}>
              <span lang="ja">{MATERIAL_JA[x]}</span>
              <b>
                {MATERIAL_CODES[x] && <i>{MATERIAL_CODES[x]}</i>} {T.video.kinds[x]}
              </b>
            </button>
          ))}
        </div>
      </Rule>
      <div className="mam-fields exs-fields">
        {kind === "grammar" && program !== "foundation" && (
          <GrammarPick
            register={register}
            mark={mark}
            program={program}
            level={level}
            lessons={classLessons}
            onLevel={(n) => {
              setLevel(n);
              setKey(null);
              setFresh(null);
            }}
            value={key}
            onPick={(k) => {
              setKey(k);
              setFresh(null);
            }}
            fresh={fresh}
            onFresh={(p) => {
              setFresh(p);
              if (p) setKey(null);
            }}
            tx={tx}
            id={id}
          />
        )}
        {kind === "question" && <QuestionPick key={id} mark={mark} value={key} onPick={setKey} tx={tx} id={id} />}
        {kind !== "grammar" && kind !== "question" && (
          <MaterialPick
            key={`${program}-${kind}`}
            id={id}
            kind={kind}
            program={program}
            level={level}
            onLevel={(n) => {
              setLevel(n);
              setKey(null);
            }}
            category={category}
            onCategory={(c) => {
              setCategory(c);
              setKey(null);
            }}
            value={key}
            onPick={setKey}
            lessons={classLessons}
            register={register}
            mark={mark}
            tx={tx}
          />
        )}
      </div>

      {key && (
        <div className="exs-source" data-testid={`${id}-source`}>
          {!src ? (
            <p className="mam-note">{tx("loading")}</p>
          ) : src.error ? (
            <p className="mam-error">{src.error}</p>
          ) : (
            src.source && <SourceCard s={src.source} code={materialCode(key, src.source.kind)} warnings={src.warnings} tx={tx} />
          )}
        </div>
      )}
    </>
  );
  /** Pengaturan papan bersuara: naskah ditulis AI, papannya dibacakan suara mesin, tanpa avatar. */
  const options = (
    <>
      <Rule title={tx("modesTitle")}>
        <div className="t-mm" role="group" aria-label={tx("modesTitle")}>
          {EXPLAIN_MODES.map((m) => (
            <button key={m} type="button" aria-pressed={modes.includes(m)} onClick={() => setModes((x) => EXPLAIN_MODES.filter((y) => (y === m ? !x.includes(m) : x.includes(y))))} data-testid={`exs-mode-${m}`}>
              <i aria-hidden />
              {tx(`modes.${m}`)}
            </button>
          ))}
        </div>
        <p className="mam-hint" data-testid="exs-mode-hint">
          {tx("modesHint")}
        </p>
      </Rule>
      {modes.includes("deep") && (
        <Rule title={tx("minutesTitle")}>
          <Pick label={tx("minutesTitle")} options={[3, 5, 10]} value={minutes} text={(n) => tx("minutes", { n })} onPick={setMinutes} testId="exs-minutes" />
        </Rule>
      )}
      <label className="mam-field exs-request">
        <span>{tx("request")}</span>
        <textarea rows={2} maxLength={1200} value={request} placeholder={tx("requestPlaceholder")} onChange={(e) => setRequest(e.target.value)} data-testid="exs-request" />
      </label>
    </>
  );
  const title = src?.source?.title ?? fresh;
  return (
    <ExplainerVideoStudio
      T={T}
      items={videos}
      onItems={setVideos}
      ensure={() => ensure("exv")}
      onMaterial={showPattern}
      onFilled={() => setFilled((n) => n + 1)}
      picker={picker}
      way={way}
      onWay={setWay}
      subject={{ key: fresh ? null : key || null, title: title ?? null, place: [T.video.kinds[kind], kind === "kana" || kind === "question" ? "" : `N${level}`].filter(Boolean).join(", ") }}
      board={{
        items,
        options,
        busy: busy !== null,
        writing: busy === "generate",
        ready: modes.length > 0,
        notice,
        open: opened && current ? { title: current.title, status: current.status } : null,
        currentId: current?.id ?? null,
        review: current && (
          <Review T={T} onTip={() => void open(current.id)} key={`${current.id}-${current.status}`} x={current} tx={tx} busy={busy} onSave={(scenes, publish) => act("save", { scenes, publish })} onApprove={() => act("approve")} onReject={(note) => act("reject", { note })} onDelete={remove} away={!opened} />
        ),
        onWrite: () => void generate(),
        onOpen: (x) => void open(x),
        onClose: () => {
          setOpened(false);
          setNotice(null);
        },
      }}
      tx={tx}
    />
  );
}

type Tx = (key: string, vars?: Record<string, string | number>) => string;

/** Kode tetap jenis materi (BP, KJ, KK, DK, CK, KW). */
function MaterialCode({ code }: { code: string }) {
  return (
    <span className="exs-code" data-testid="material-code">
      {code}
    </span>
  );
}

function SourceCard({ s, code, warnings, tx }: { s: ExplainSource; code: string | null; warnings: string[]; tx: Tx }) {
  return (
    <>
      <b lang="ja">
        {code && <MaterialCode code={code} />} {s.title} {s.level && <small>{s.level}</small>}
      </b>
      {s.meaning.id && <p>{s.meaning.id}</p>}
      {s.text && (
        <p className="exs-text" lang="ja">
          {s.text.length > 160 ? `${s.text.slice(0, 160)}…` : s.text}
        </p>
      )}
      <p className="mam-hint">{tx("sourceUses", { e: s.examples.length, c: s.similar.length, q: s.questions.length })}</p>
      {s.questions.map((q, i) => (
        <p key={i} className="exs-q" lang="ja">
          <b>{q.code ?? `${i + 1}`}</b> {q.stem} <small>{tx("keyIs", { n: q.answer, o: q.options[q.answer - 1].text })}</small>
        </p>
      ))}
      {warnings.map((w) => (
        <p key={w} className="mam-hint is-warn">
          {w}
        </p>
      ))}
    </>
  );
}

function GrammarPick({ mark, program, level, lessons, onLevel, value, onPick, fresh, onFresh, register, tx, id }: { mark: VideoMark; program: PatternProgram; level: number; /** Pertemuan pola yang isinya ada di kode (kelas JFT). */ lessons: CodeLesson[]; onLevel: (n: number) => void; value: string | null; onPick: (k: string | null) => void; fresh: string | null; onFresh: (pattern: string | null) => void; register: (id: string, resolve: PatternResolve | null) => void; tx: Tx; id: string }) {
  // Daftar level sebelumnya tidak ditampilkan dengan nama level yang baru
  const [got, setGot] = useState<{ at: string; items: PatternChoice[] } | null>(null);
  const at = `${program}-${level}`;
  const items = got?.at === at ? got.items : null;
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    api(`/admin/explainers/patterns?program=${program}&level=${level}${value?.startsWith("grammar:") ? `&keep=${value.slice(8)}` : ""}`, choiceList)
      .then((d) => alive && setGot({ at, items: d }))
      .catch(() => alive && setGot({ at, items: [] }));
    return () => {
      alive = false;
    };
  }, [at, level, program, tick, value]);
  // Urutan dan modulnya sama dengan roadmap kelas Grammar (docs/147). Nama katalog yang belum ada di kelas menyusul di bawahnya.
  const edition = program === "jlpt" ? grammarBookOf(level) : undefined;
  const { info: book } = useCurriculumInfo(edition?.slug, !!edition);
  const ready = !!items && !(edition && book === undefined);
  const modules = useMemo(() => classGroups((items ?? []).flatMap((c) => (c.in_class && c.item ? [c.item] : [])), level, book), [items, level, book]);
  const others = items?.filter((c) => !c.in_class) ?? [];
  const rows = [...new Set(others.map((c) => c.row))];
  const label = (item: GrammarItem, name: string) => mark(`grammar:${item.id}`, `${name}${item.jlpt_level !== level ? ` · N${item.jlpt_level}` : ""} · ${tx("nQuestions", { n: item.question_count })}`);
  const NEW = "new:";
  return (
    <>
      <LevelPick program={program} level={level} onLevel={onLevel} label={tx("level")} />
      <label className="mam-field is-wide">
        <span>{tx("pattern")}</span>
        <select
          value={value ?? (fresh ? NEW + fresh : "")}
          onChange={(e) => (e.target.value.startsWith(NEW) ? onFresh(e.target.value.slice(NEW.length)) : onPick(e.target.value || null))}
          data-testid={`${id}-grammar`}
        >
          <option value="">{!ready ? tx("loading") : items.length ? tx("choose") : tx("newPattern.none")}</option>
          {ready &&
            modules.map((m) => (
              <optgroup key={`m${m.index}`} label={tx("newPattern.module", { n: String(m.index).padStart(2, "0"), name: m.name || tx("newPattern.otherModule") })}>
                {m.items.map((item, i) => (
                  <option key={item.id} value={`grammar:${item.id}`}>
                    {label(item, `${i + 1}. ${item.pattern}`)}
                  </option>
                ))}
              </optgroup>
            ))}
          {ready && rows.map((row) => (
            <optgroup key={row} label={row ? tx(program === "jlpt" ? "newPattern.outside" : "newPattern.row", { row, n: level }) : tx("newPattern.added")}>
              {others
                .filter((c) => c.row === row)
                .map(({ pattern, item }) => (
                  <option key={item?.id ?? pattern} value={item ? `grammar:${item.id}` : NEW + pattern}>
                    {item ? label(item, pattern) : pattern}
                  </option>
                ))}
            </optgroup>
          ))}
          {lessons.length > 0 && (
            <optgroup label={lessons[0].group}>
              {lessons.map((l) => (
                <option key={l.key} value={l.key}>
                  {mark(l.key, l.label)}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </label>
      <p className="mam-hint" data-testid={`${id}-list-hint`}>
        {tx(`newPattern.${edition && book?.patterns.length ? "listHintBook" : program === "jlpt" ? "listHint" : "listHintJft"}`, { n: items?.length ?? "…" })}
      </p>
      {program === "jft" && <JftShare level={level} mark={mark} onSaved={() => setTick((x) => x + 1)} tx={tx} />}
      <LessonPattern
        video={id === "exv"}
        register={register}
        program={program}
        level={level}
        selected={items?.find((c) => c.item && `grammar:${c.item.id}` === value)?.item ?? null}
        fresh={fresh}
        onTyped={() => onFresh(null)}
        onSaved={(key, n) => {
          if (n !== level) onLevel(n);
          onPick(key);
          setTick((x) => x + 1);
        }}
        onDeleted={() => {
          onPick(null);
          setTick((x) => x + 1);
        }}
        tx={tx}
        id={id}
      />
    </>
  );
}

function QuestionPick({ mark, value, onPick, tx, id: pre }: { mark: VideoMark; value: string | null; onPick: (k: string | null) => void; tx: Tx; id: string }) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<QuestionListItem[] | null>(null);
  useEffect(() => {
    let alive = true;
    const id = window.setTimeout(() => {
      api(`/questions?page_size=20${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ""}`, questionListSchema)
        .then((d) => alive && setItems(d.items))
        .catch(() => alive && setItems([]));
    }, 300);
    return () => {
      alive = false;
      window.clearTimeout(id);
    };
  }, [q]);
  return (
    <div className="mam-field is-wide">
      <label htmlFor={`${pre}-q`}>
        <Search className="inline size-3.5" aria-hidden /> {tx("searchQuestion")}
      </label>
      <input id={`${pre}-q`} value={q} onChange={(e) => setQ(e.target.value)} data-testid={`${pre}-question-search`} />
      <ul className="exs-questions">
        {items?.map((x) => (
          <li key={x.id}>
            <button type="button" aria-pressed={value === `question:${x.id}`} onClick={() => onPick(`question:${x.id}`)}>
              <b>{mark(`question:${x.id}`, x.code ?? "")}</b> <span lang="ja">{x.stem_ja}</span>
            </button>
          </li>
        ))}
        {items?.length === 0 && <li className="mam-note">{tx("noQuestions")}</li>}
      </ul>
    </div>
  );
}

/** Opening atau penutup tetap: terlihat di editor supaya jelas urutannya, tetapi tidak bisa diubah atau dihapus. */
function FixedScene({ scene, title, note, lang }: { scene: ExplainScene; title: string; note: string; lang: ExplainLang }) {
  return (
    <div className="exs-fixed" data-testid={`exs-${scene.kind}`}>
      <b>
        <Lock className="inline size-3.5" aria-hidden /> {title}
      </b>
      <p lang="ja">{scene.say.ja}</p>
      {lang !== "ja" && <p lang={lang}>{scene.say[lang]}</p>}
      <small>{note}</small>
    </div>
  );
}

/** Pemrosesan suara setelah naskah disimpan, dibaca dari backend (jumlah audio yang benar-benar sudah tersimpan). */
function AudioStatus({ id, tx }: { id: string; tx: Tx }) {
  const [p, setP] = useState<z.infer<typeof audioProgressSchema> | null>(null);
  useEffect(() => {
    let alive = true;
    let timer = 0;
    const read = async () => {
      const d = await api(`/admin/explainers/${id}/audio`, audioProgressSchema).catch(() => null);
      if (!alive) return;
      if (d) setP(d);
      if (!d || (d.working && d.ready < d.total)) timer = window.setTimeout(read, 3000);
    };
    void read();
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [id]);
  if (!p) return null;
  const state = !p.total ? "off" : p.ready >= p.total ? "ready" : p.working ? "working" : "later";
  return (
    <p className="exs-audio" role="status" data-testid="exs-audio" data-state={state}>
      {state === "working" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : state === "ready" ? <CheckCircle2 className="size-4" aria-hidden /> : <AlertTriangle className="size-4" aria-hidden />}
      {tx(`audio.${state}`, { r: p.ready, t: p.total })}
    </p>
  );
}

/** Status "sedang berbicara" tidak dipakai di pratinjau. Fungsi tetap supaya pemutar tidak berhenti saat render ulang. */
const ignore = () => undefined;

/** Suara untuk pratinjau, sama dengan di ruang kelas. */
function usePreviewVoice() {
  const voiceRef = useRef<SenseiVoice | null>(null);
  const [server, setServer] = useState<ServerVoiceStatus | null>(null);
  useEffect(() => {
    const p = new SenseiVoice(ignore);
    voiceRef.current = p;
    let alive = true;
    void serverVoiceStatus().then((s) => alive && setServer(s));
    return () => {
      alive = false;
      p.dispose();
      voiceRef.current = null;
    };
  }, []);
  return { voiceRef, serverReady: !!server?.available, languages: server?.languages ?? ["ja"], narrator: server?.narrator, voice: "male", onSpeaking: ignore } satisfies PlayerVoice;
}

function Review({
  T,
  onTip,
  x,
  tx,
  busy,
  onSave,
  onApprove,
  onReject,
  onDelete,
  away,
}: {
  /** Ruangnya sedang ditutup: pemutar dilepas supaya suaranya berhenti. */
  away: boolean;
  T: DeskText;
  /** コツ pola berubah: papannya dimuat ulang. */
  onTip: () => void;
  x: ExplainerAdmin;
  tx: Tx;
  busy: string | null;
  onSave: (scenes: ExplainScene[], publish?: boolean) => void;
  onApprove: () => void;
  onReject: (note: string) => void;
  onDelete: () => void;
}) {
  const sound = usePreviewVoice();
  const [scenes, setScenes] = useState(x.scenes);
  const [lang, setLang] = useState<ExplainLang>("id");
  const [note, setNote] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const dirty = JSON.stringify(scenes) !== JSON.stringify(x.scenes);
  // Hasil simpan dari server (termasuk furigana baru) menjadi isi editor
  const [seen, setSeen] = useState(x.scenes);
  if (seen !== x.scenes) {
    setSeen(x.scenes);
    setScenes(x.scenes);
  }
  const shown = useMemo(() => [playable(x)], [x]);
  const errors = x.issues.filter((i) => i.level === "error");
  const patch = (i: number, p: Partial<ExplainScene>) => setScenes((s) => s.map((y, j) => (j === i ? { ...y, ...p } : y)));

  if (x.status === "generating" || x.status === "failed")
    return (
      <section className="mam-card exs-wide" data-testid="exs-review" data-status={x.status}>
        <p className="exs-wait">
          {x.status === "generating" ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <AlertTriangle className="size-5" aria-hidden />}
          {x.status === "generating" ? tx("writing", { m: tx(`modes.${x.mode}`) }) : x.error}
        </p>
      </section>
    );

  return (
    <>
      <section className="mam-card exs-wide" aria-labelledby="exs-review-title" data-testid="exs-review" data-status={x.status}>
        <header className="mam-card-head">
          <h3 id="exs-review-title">
            <Eye className="size-4" aria-hidden /> {tx("reviewTitle")}: <span lang="ja">{x.title}</span> · {tx(`modes.${x.mode}`)}
          </h3>
        </header>
        {(x.issues.length > 0 || x.stale) && (
          <ul className="exs-issues" data-testid="exs-issues">
            {x.stale && (
              <li className="is-warn">
                <AlertTriangle className="size-4" aria-hidden /> {tx("stale")}
              </li>
            )}
            {x.issues.map((i, n) => (
              <li key={n} className={`is-${i.level}`}>
                {i.level === "error" ? <XCircle className="size-4" aria-hidden /> : <AlertTriangle className="size-4" aria-hidden />}
                <span>
                  {i.scene ? <b>{tx("sceneN", { n: i.scene })}: </b> : null}
                  {i.message}
                </span>
              </li>
            ))}
          </ul>
        )}
        <TipBox T={T} patternKey={x.key} onChanged={onTip} />
        {x.scenes.length > 0 && !away && (
            <ExplainerPlayer key={x.id} scripts={shown} sound={sound} draft={x.status !== "approved"} />
        )}
        <p className="mam-hint" data-testid="exs-tokens">
          {tx("tokens", { i: x.tokens_in, o: x.tokens_out, m: x.model ?? "-" })}
        </p>
        <div className="exs-actions">
          <button type="button" className="dk-btn" onClick={onApprove} disabled={!!busy || dirty || errors.length > 0 || x.status === "approved"} data-testid="exs-approve">
            <CheckCircle2 className="size-4" aria-hidden /> {x.status === "approved" ? tx("isLive") : tx("approve")}
          </button>
          <input value={note} maxLength={1000} placeholder={tx("rejectNote")} aria-label={tx("rejectNote")} onChange={(e) => setNote(e.target.value)} />
          <button type="button" className="mam-btn" onClick={() => onReject(note)} disabled={!!busy || x.status === "rejected"} data-testid="exs-reject">
            <XCircle className="size-4" aria-hidden /> {x.status === "approved" ? tx("unpublish") : tx("reject")}
          </button>
          <button type="button" className="mam-btn" onClick={() => (confirmDelete ? onDelete() : setConfirmDelete(true))} disabled={!!busy} data-testid="exs-delete">
            <Trash2 className="size-4" aria-hidden /> {confirmDelete ? tx("deleteSure") : tx("delete")}
          </button>
        </div>
        {x.review_note && <p className="mam-note">{tx("noteWas", { n: x.review_note })}</p>}
      </section>

      <section className="mam-card exs-wide" aria-labelledby="exs-edit-title" data-testid="exs-editor">
        <header className="mam-card-head">
          <h3 id="exs-edit-title">
            <PenLine className="size-4" aria-hidden /> {tx("editTitle")}
          </h3>
          <div className="avc-seg" role="tablist" aria-label={tx("lang")}>
            {EXPLAIN_LANGS.map((l) => (
              <button key={l.id} type="button" role="tab" aria-selected={lang === l.id} onClick={() => setLang(l.id)}>
                {l.label}
              </button>
            ))}
          </div>
        </header>
        <p className="mam-hint" data-testid="exs-live-rule">
          <FileText className="inline size-3.5" aria-hidden /> {tx(x.status === "approved" ? "editLive" : "editDraft")}
        </p>
        <FixedScene scene={x.opening} title={tx("scene.opening")} note={tx("fixedNote")} lang={lang} />
        <ol className="exs-scenes">
          {scenes.map((s, i) => (
            <li key={i}>
              <div className="exs-scene-head">
                <b>
                  {i + 1}. {tx(`scene.${s.kind}`)}
                  {s.ref ? ` ${s.ref}` : ""}
                </b>
                {(s.kind === "answer" || s.kind === "question") && (
                  <label>
                    {tx("option")}
                    <select value={s.focus_option ?? ""} onChange={(e) => patch(i, { focus_option: e.target.value ? Number(e.target.value) : null })}>
                      <option value="">-</option>
                      {(x.source.questions[(s.ref ?? 1) - 1]?.options ?? []).map((o, n) => (
                        <option key={n} value={n + 1}>
                          {n + 1}. {o.text}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {s.kind === "arrange" && (
                  <label>
                    {tx("order")}
                    <input value={s.order.join(" ")} onChange={(e) => patch(i, { order: e.target.value.split(/\D+/).filter(Boolean).map(Number) })} />
                  </label>
                )}
                <button type="button" className="mam-icon-btn" onClick={() => setScenes((y) => y.filter((_, j) => j !== i))} disabled={scenes.length < 2} aria-label={tx("removeScene", { n: i + 1 })}>
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
              <textarea rows={3} lang={lang} value={s.say[lang]} aria-label={tx("sceneN", { n: i + 1 })} onChange={(e) => patch(i, { say: { ...s.say, [lang]: e.target.value } })} data-testid={`exs-say-${i}`} />
              {s.points.map((p, n) => (
                <input key={n} lang={lang} value={p[lang]} aria-label={tx("pointN", { n: n + 1 })} onChange={(e) => patch(i, { points: s.points.map((y, m) => (m === n ? { ...y, [lang]: e.target.value } : y)) })} />
              ))}
            </li>
          ))}
        </ol>
        <FixedScene scene={x.closing} title={tx("scene.closing")} note={tx("fixedNote")} lang={lang} />
        <div className="exs-actions">
          <button type="button" className="mam-btn is-primary" onClick={() => onSave(scenes)} disabled={!dirty || !!busy} data-testid="exs-save">
            {busy === "save" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />} {tx(x.status === "approved" ? "saveLive" : "save")}
          </button>
          {x.status !== "approved" && (
            <button type="button" className="mam-btn" onClick={() => onSave(scenes, true)} disabled={!dirty || !!busy} data-testid="exs-save-publish">
              <CheckCircle2 className="size-4" aria-hidden /> {tx("savePublish")}
            </button>
          )}
          <button type="button" className="mam-btn" onClick={() => setScenes(x.scenes)} disabled={!dirty || !!busy}>
            <RotateCcw className="size-4" aria-hidden /> {tx("undo")}
          </button>
        </div>
        <AudioStatus key={JSON.stringify(x.scenes.map((s) => s.say))} id={x.id} tx={tx} />
      </section>
    </>
  );
}
