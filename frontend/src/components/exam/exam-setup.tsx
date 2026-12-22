"use client";

/**
 * Persiapan ujian (/exam?tab=mock&type=jlpt|jft|class|quiz). Menggantikan form Mock Exam Center dan Exam Class lama dengan
 * semua pilihannya: level, bagian, waktu, sumber soal, folder, dokumen, audio, kesulitan, dan pemilihan adaptif.
 */
import Link from "next/link";
import { ArrowRight, Clock, Loader2, Play, RotateCcw, Settings2, SlidersHorizontal, SquareCheckBig, TableProperties, TriangleAlert } from "lucide-react";
import { useState, type ReactNode } from "react";
import { AdminLink } from "@/components/questions/admin-link";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import {
  ALL_GROUPS, CATEGORIES, EXAM_TYPES, groupCategories, LEVELS, MAX_COUNT, MIN_MOCK_QUESTIONS, MOCK_GROUPS, mockPlan, SCALES, sessionHref,
  type ExamType, type MockGroup, type Scale,
} from "@/lib/exam-room";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { localizeTitle } from "@/lib/i18n/server-text";
import { practiceStartHref } from "@/lib/practice-links";
import type { Category } from "@/lib/schemas";
import { CardTitle } from "./exam-dashboard";
import { useAvailability, useExamSettings, useJftPool, useMockAvailability, useQuestionPool, useStartExam, type RoomData } from "./use-exam";

const k = (s: string) => s as I18nKey;
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export function ExamSetup({ type: asked, level, category, data }: { type: ExamType | null; level: number | null; category: Category | null; data: RoomData }) {
  const { t } = useI18n();
  const [settings] = useExamSettings();
  const [picked, setPicked] = useState<ExamType | null>(asked);
  const type = picked ?? settings.type;
  const open = data.sessions?.find((s) => s.status === "in_progress");
  return (
    <div className="exr-stack" data-testid="exam-setup">
      {open && (
        <p className="exr-notice" role="status" data-testid="exam-open">
          <Clock aria-hidden />
          <span>
            <b>{t("mock.inProgressTitle")}.</b> {t("mock.inProgressBody", { title: localizeTitle(open.title), a: open.answered, b: open.total_questions })}
          </span>
          <Link href={sessionHref(open)} className="exr-more">
            {t("mock.continue")} <ArrowRight aria-hidden />
          </Link>
        </p>
      )}
      <Choices label={t("examRoom.type")} options={EXAM_TYPES} value={type} onPick={setPicked} text={(x) => t(k(`examRoom.types.${x}`))} testId="setup-type" />
      {type === "jlpt" ? <MockSetup asked={level} /> : <QuestionSetup key={type} type={type} level={level} category={category} />}
    </div>
  );
}

// ------------------------------------------------------------------ simulasi JLPT

type Source = "bank" | "auto" | "document";

function MockSetup({ asked }: { asked: number | null }) {
  const { t, locale } = useI18n();
  const [settings] = useExamSettings();
  const [pickedLevel, setPickedLevel] = useState(asked);
  const level = pickedLevel ?? settings.level;
  const [pickedScale, setScale] = useState<Scale | null>(null);
  const scale = pickedScale ?? settings.scale;
  const [groups, setGroups] = useState<MockGroup[]>(ALL_GROUPS);
  const [customTime, setCustomTime] = useState(false);
  const [minutes, setMinutes] = useState("");
  const [source, setSource] = useState<Source>("bank");
  const [folders, setFolders] = useState<string[]>([]);
  const [doc, setDoc] = useState("");
  const [audio, setAudio] = useState("");
  const [pickedUnverified, setUnverified] = useState<boolean | null>(null);
  const unverified = pickedUnverified ?? settings.unverified;
  const [unleveled, setUnleveled] = useState(false);
  const [pickedAi, setAi] = useState<boolean | null>(null);
  const ai = pickedAi ?? settings.aiAnalysis;
  const { busy, start } = useStartExam();

  const scope = {
    level,
    source,
    folder_ids: source === "bank" ? folders : [],
    source_document_id: (source === "document" && doc) || null,
    audio_folder_id: audio || null,
    include_unverified_keys: unverified,
    include_unleveled: unleveled,
  };
  const avail = useMockAvailability(scope);
  const cats = groupCategories(groups);
  const custom = customTime ? Number(minutes) : null;
  const badTime = custom !== null && !(custom >= 5 && custom <= 300);
  const plan = avail && mockPlan(avail, cats, scale, badTime ? null : custom);
  const bp = avail?.blueprint;
  const blocker = !groups.length
    ? t("mock.needGroup")
    : source === "document" && !doc
      ? t("mock.needDoc")
      : badTime
        ? t("mock.customInvalid")
        : plan && plan.total < MIN_MOCK_QUESTIONS
          ? t("mock.needMin", { n: plan.total })
          : null;

  // Folder dan dokumen milik level lama tidak berlaku di level baru
  const pickLevel = (l: number) => {
    setPickedLevel(l);
    setFolders([]);
    setDoc("");
  };

  return (
    <div className="exr-setup">
      <section className="mcl-card exr-card" aria-labelledby="setup-title">
        <CardTitle id="setup-title" icon={SlidersHorizontal} sub={t("mock.subtitle")}>
          {t("examRoom.types.jlpt")}
        </CardTitle>
        <Row title={t("mock.step1")}>
          <Choices label={t("mock.step1")} options={LEVELS} value={level} onPick={pickLevel} text={(l) => `N${l}`} testId="setup-level" />
        </Row>
        <Row title={t("mock.scaleLabel")}>
          <Choices label={t("mock.scaleLabel")} options={Object.keys(SCALES) as Scale[]} value={scale} onPick={setScale} text={(s) => t("mock.scaleOption", { label: t(k(`mock.scale_${s}`)), pct: SCALES[s] * 100 })} testId="setup-scale" />
        </Row>
        <Row title={t("mock.fmtSub")}>
          <div className="exr-checks">
            {MOCK_GROUPS.map((g) => (
              <label key={g.key}>
                <input type="checkbox" checked={groups.includes(g.key)} onChange={() => setGroups(toggle(groups, g.key))} />
                <b lang="ja">{g.ja}</b> {locale !== "ja" && t(k(`mock.group_${g.key}`))}
              </label>
            ))}
          </div>
        </Row>
        <Row title={t("mock.timeSub")} note={t("mock.timerNote")}>
          <div className="exr-checks">
            <label>
              <input type="radio" name="time" checked={!customTime} onChange={() => setCustomTime(false)} /> {t("mock.timeOfficial", { n: bp?.official_total_minutes ?? "…" })}
            </label>
            <label>
              <input type="radio" name="time" checked={customTime} onChange={() => setCustomTime(true)} /> {t("mock.timeCustom")}
              <Input type="number" min={5} max={300} value={minutes} disabled={!customTime} placeholder={t("mock.minutesPh")} aria-label={t("mock.customAria")} onChange={(e) => setMinutes(e.target.value)} className="h-8 w-24" />
            </label>
          </div>
        </Row>
        <SwitchRow checked={ai} onChange={setAi} title={t("mock.aiTitle")} note={t("mock.aiNote")} />
        <details className="exr-more-options">
          <summary>
            <Settings2 aria-hidden /> {t("mock.advanced")}
          </summary>
          <Row title={t("mock.step2")} note={t(k(source === "auto" ? "mock.autoNote" : `mock.src_${source}_desc`), { n: level })}>
            <Choices label={t("mock.step2")} options={["bank", "auto", "document"] as const} value={source} onPick={setSource} text={(s) => t(k(`mock.src_${s}`))} testId="setup-source" />
          </Row>
          {source === "bank" && avail && (
            <Row title={t("mock.folderAria")} note={avail.folders.length ? t("mock.folderNote", { n: level }) : undefined}>
              {avail.folders.length ? (
                <div className="exr-choices">
                  {avail.folders.map((f) => (
                    <button key={f.id} type="button" aria-pressed={folders.includes(f.id)} onClick={() => setFolders(toggle(folders, f.id))}>
                      {f.name} ({f.questions})
                    </button>
                  ))}
                </div>
              ) : (
                <p className="mcl-note">
                  {t("mock.noFolder", { n: level })} <AdminLink href="/resources/content-studio/files" className="underline">{t("mock.setFolderLevel")}</AdminLink>
                </p>
              )}
            </Row>
          )}
          {source === "document" && avail && (
            <Row title={t("mock.docLabel", { n: level })}>
              <NativeSelect aria-label={t("mock.docLabel", { n: level })} value={doc} onChange={(e) => setDoc(e.target.value)}>
                <option value="">{avail.documents.length ? t("mock.docPick") : t("mock.noDoc", { n: level })}</option>
                {avail.documents.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.filename} · {t("mock.docQuestions", { n: d.questions })}
                  </option>
                ))}
              </NativeSelect>
            </Row>
          )}
          {groups.includes("choukai") && avail && (
            <Row title={t("mock.audioSub")}>
              <NativeSelect aria-label={t("mock.audioFolderAria")} value={audio} onChange={(e) => setAudio(e.target.value)}>
                <option value="">{t("mock.audioLinked")}</option>
                {avail.audio_folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {t("mock.audioOption", { name: f.name, n: f.questions })}
                  </option>
                ))}
              </NativeSelect>
            </Row>
          )}
          <SwitchRow checked={unverified} onChange={setUnverified} title={t("mock.unverifiedTitle")} note={t("mock.unverifiedNote")} />
          <SwitchRow checked={unleveled} onChange={setUnleveled} title={t("mock.unleveledTitle")} note={t("mock.unleveledNote")} />
        </details>
      </section>

      <aside className="mcl-card exr-card exr-summary" aria-labelledby="format-title" data-testid="format-panel">
        <CardTitle id="format-title" icon={TableProperties}>
          {t("mock.fmtTitle", { n: level })}
        </CardTitle>
        {avail === null ? (
          <p className="exr-empty">{t("practice.poolError")}</p>
        ) : !plan || !bp ? (
          <div className="exr-skel" aria-busy />
        ) : (
          <>
            <table className="exr-table">
              <thead>
                <tr>
                  <th>{t("mock.colSection")}</th>
                  <th className="is-num">{t("mock.colQuestions")}</th>
                  <th className="is-num">{t("mock.colTime")}</th>
                </tr>
              </thead>
              <tbody>
                {plan.rows.map((r) => (
                  <tr key={r.key} className={r.on ? undefined : "is-off"}>
                    <td lang="ja">{r.title}</td>
                    <td className="is-num">{r.on ? `${r.got}/${r.target}` : "-"}</td>
                    <td className="is-num is-nowrap">{r.got ? t("mock.minutes", { n: r.minutes }) : t("mock.minutesParen", { n: r.official })}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th>{t("mock.total")}</th>
                  <th className="is-num">{plan.total}</th>
                  <th className="is-num">{t("mock.minutes", { n: plan.minutes })}</th>
                </tr>
              </tfoot>
            </table>
            <p className="mcl-note">
              {t("mock.passRule", { pass: bp.pass_total, max: bp.total_max, mins: bp.scoring_sections.map((s) => s.min).join("/"), names: bp.scoring_sections.map((s) => s.title.replace(/（.*）/, "")).join(", ") })}
            </p>
            {groups.includes("choukai") && avail.listening_without_audio > 0 && <Warn>{t("mock.warnNoAudio", { n: avail.listening_without_audio })}</Warn>}
            {avail.unleveled > 0 && !unleveled && <Warn>{t("mock.warnUnleveled", { n: avail.unleveled })}</Warn>}
          </>
        )}
        <StartButton
          busy={busy}
          disabled={!plan || !!blocker}
          note={blocker ?? t("mock.estimateNote")}
          onClick={() => start({ type: "jlpt", body: { ...scope, categories: cats, scale, custom_minutes: custom, ai_analysis: ai } })}
        />
      </aside>
    </div>
  );
}

// ------------------------------------------------------------------ simulasi JFT, Class Exam, Quiz

function QuestionSetup({ type, level: askedLevel, category }: { type: Exclude<ExamType, "jlpt">; level: number | null; category: Category | null }) {
  const { t } = useI18n();
  const [settings] = useExamSettings();
  const isJft = type === "jft";
  const [cats, setCats] = useState<Category[]>(category ? [category] : []);
  const [level, setLevel] = useState<number | null>(askedLevel);
  const [diff, setDiff] = useState<number[]>([]);
  const [pickedCount, setCount] = useState<number | null>(null);
  const [pickedMinutes, setMinutes] = useState<number | null>(null);
  const [pickedUnverified, setUnverified] = useState<boolean | null>(null);
  const unverified = pickedUnverified ?? settings.unverified;
  const [recommend, setRecommend] = useState(false);
  const count = pickedCount ?? settings.count;
  const minutes = type === "quiz" ? 0 : (pickedMinutes ?? settings.minutes);
  const { busy, start } = useStartExam();

  const jft = useJftPool(isJft);
  const avail = useAvailability(!isJft, unverified);
  const filters = { categories: cats, level, difficulty: diff, include_unverified_keys: unverified };
  const matching = useQuestionPool(isJft ? null : filters);

  const counts = isJft ? jft?.counts : avail?.by_category;
  const jftCats = CATEGORIES.filter((c) => jft?.counts[c] && (!cats.length || cats.includes(c)));
  const pool = isJft ? (jft ? jftCats.reduce((a, c) => a + jft.counts[c], 0) : jft) : matching;
  const got = Math.min(count, pool ?? 0);

  function go() {
    if (type !== "jft") return start({ type, filters, count, minutes, recommend });
    if (jft) return start({ type, pool: jft, categories: jftCats, count, minutes, unverified });
  }

  return (
    <div className="exr-setup">
      <section className="mcl-card exr-card" aria-labelledby="setup-title">
        <CardTitle id="setup-title" icon={SlidersHorizontal} sub={t(k(`examRoom.setup.${type}`))}>
          {t(k(`examRoom.types.${type}`))}
        </CardTitle>
        {!isJft && (
          <Row title={t("practice.levelTitle")}>
            <Choices label={t("practice.levelTitle")} options={[0, ...LEVELS]} value={level ?? 0} onPick={(l) => setLevel(l || null)} text={(l) => (l ? `N${l}` : t("practice.levelAll"))} testId="setup-level" />
          </Row>
        )}
        <Row title={t("practice.catTitle")} note={t("practice.catNote")}>
          <div className="exr-checks">
            {CATEGORIES.map((c) => (
              <label key={c}>
                <input type="checkbox" checked={cats.includes(c)} onChange={() => setCats(toggle(cats, c))} data-testid={`setup-cat-${c}`} />
                <b>{t(k(`practice.cat_${c}`))}</b> {counts && level === null && `(${counts[c] ?? 0})`}
              </label>
            ))}
          </div>
        </Row>
        <Row title={t("practice.countTitle")}>
          <NumberField label={t("practice.countTitle")} min={1} max={MAX_COUNT} value={count} onChange={setCount} />
        </Row>
        {type !== "quiz" && (
          <Row title={t("practice.timerLabel")} note={t("examRoom.zeroMinutes")}>
            <NumberField label={t("practice.timerLabel")} min={0} max={240} value={minutes} onChange={setMinutes} />
          </Row>
        )}
        {!isJft && (
          <Row title={t("practice.diffTitle")} note={t("practice.diffNote")}>
            <div className="exr-choices">
              {LEVELS.map((d) => (
                <button key={d} type="button" aria-pressed={diff.includes(d)} aria-label={t("practice.diffAria", { n: d })} onClick={() => setDiff(toggle(diff, d))}>
                  {d}
                </button>
              ))}
            </div>
          </Row>
        )}
        <SwitchRow checked={unverified} onChange={setUnverified} title={t("practice.aiKeyTitle")} note={t("practice.aiKeyNote")} />
        {!isJft && <SwitchRow checked={recommend} onChange={setRecommend} title={t("practice.adaptTitle")} note={t("practice.adaptNote")} />}
      </section>

      <aside className="mcl-card exr-card exr-summary" aria-labelledby="summary-title" data-testid="setup-summary">
        <CardTitle id="summary-title" icon={SquareCheckBig}>
          {t("examRoom.summary")}
        </CardTitle>
        <dl className="exr-facts">
          <div>
            <dt>{t("mock.colQuestions")}</dt>
            <dd data-testid="setup-got">{pool == null ? "…" : got}</dd>
          </div>
          <div>
            <dt>{t("mock.colTime")}</dt>
            <dd>{minutes ? t("mock.minutes", { n: minutes }) : t("examRoom.untimed")}</dd>
          </div>
          <div>
            <dt>{t("examRoom.explanations")}</dt>
            <dd>{t(type === "quiz" ? "examRoom.afterEach" : "examRoom.afterSubmit")}</dd>
          </div>
        </dl>
        {isJft && jft && !jft.total && (
          <p className="mcl-note" data-testid="jft-empty">
            {t("examRoom.jftEmpty")}{" "}
            <Link href="/course/jft" className="underline">
              {t("examRoom.openJft")}
            </Link>
          </p>
        )}
        {!isJft && pool === 0 && cats.includes("listening") && avail && (
          <p className="mcl-note">
            {avail.choukai_unpublished > 0
              ? t("practice.listeningUnpublished", { n: avail.choukai_unpublished })
              : avail.listening_without_key > 0
                ? t("practice.listeningNoKey", { n: avail.listening_without_key })
                : t("practice.listeningNone")}
          </p>
        )}
        <StartButton
          busy={busy}
          disabled={!pool}
          note={pool === undefined ? t("practice.poolLoading") : pool === null ? t("practice.poolError") : !pool ? t("practice.poolNone") : t(pool < count ? "practice.poolLess" : "practice.poolReady", { n: pool, count })}
          onClick={go}
        />
        {type === "quiz" && (
          <nav className="exr-quick-links" aria-label={t("practice.toolsTitle")}>
            {(["review", "random", "bookmark"] as const).map((m) => (
              <Link key={m} href={practiceStartHref(m)} className="mcl-outline-btn" data-testid={`exam-quick-${m}`}>
                <RotateCcw className="size-4" aria-hidden /> {t(k(`practice.mode_${m}`))}
              </Link>
            ))}
          </nav>
        )}
      </aside>
    </div>
  );
}

// ------------------------------------------------------------------ kontrol bersama

export function Row({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <div className="exr-row">
      <h3>{title}</h3>
      <div>
        {children}
        {note && <p className="mcl-note">{note}</p>}
      </div>
    </div>
  );
}

export function Choices<T extends string | number>({ label, options, value, onPick, text, testId }: { label: string; options: readonly T[]; value: T; onPick: (v: T) => void; text: (v: T) => string; testId: string }) {
  return (
    <div className="exr-choices" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={o === value} onClick={() => onPick(o)} data-testid={`${testId}-${o}`}>
          {text(o)}
        </button>
      ))}
    </div>
  );
}

export function NumberField({ label, min, max, value, onChange }: { label: string; min: number; max: number; value: number; onChange: (v: number) => void }) {
  // Teks yang sedang diketik boleh kosong; nilai yang dipakai selalu di dalam batas
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Input
      type="number"
      inputMode="numeric"
      aria-label={label}
      min={min}
      max={max}
      value={draft ?? value}
      onChange={(e) => {
        setDraft(e.target.value);
        const n = Math.round(Number(e.target.value));
        if (e.target.value && Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
      }}
      onBlur={() => setDraft(null)}
      className="h-9 w-28"
    />
  );
}

export function SwitchRow({ checked, onChange, title, note }: { checked: boolean; onChange: (v: boolean) => void; title: string; note: string }) {
  return (
    <label className="exr-switch">
      <Switch checked={checked} onCheckedChange={onChange} aria-label={title} />
      <span>
        <b>{title}</b>
        <small>{note}</small>
      </span>
    </label>
  );
}

function Warn({ children }: { children: ReactNode }) {
  return (
    <p className="exr-warn">
      <TriangleAlert aria-hidden /> {children}
    </p>
  );
}

function StartButton({ busy, disabled, note, onClick }: { busy: boolean; disabled: boolean; note: string; onClick: () => void }) {
  const { t } = useI18n();
  return (
    <div className="exr-start">
      <button type="button" className="exr-btn" onClick={onClick} disabled={busy || disabled} data-testid="setup-start">
        {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Play aria-hidden />} {t("mock.start")}
      </button>
      <p className="mcl-note" aria-live="polite" data-testid="setup-note">
        {note}
      </p>
    </div>
  );
}
