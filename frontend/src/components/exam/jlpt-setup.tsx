"use client";

/**
 * Persiapan Simulasi JLPT (/exam/jlpt), kit user "MANABI_JLPT_Simulation_Kit" (docs/76). Alur: Smart Exam Room, halaman ini,
 * lalu ruang simulasi. Struktur dan waktu semua level dari server (mock_blueprint.py), jumlah soal dari Question Bank.
 */
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight, BookOpen, ChartColumn, CircleCheck, ClipboardCheck, Clock, FileText, GraduationCap, Headphones, Info, Layers, List, Loader2, Monitor, Play,
  Settings2, TriangleAlert, Type, type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { ClassBackButton } from "@/components/class/class-shell";
import { StudentGateNotice } from "@/components/portal/student-gate";
import { AdminLink } from "@/components/questions/admin-link";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { ALL_GROUPS, groupCategories, LEVELS, MIN_MOCK_QUESTIONS, MOCK_GROUPS, mockPlan, SCALES, SMART_EXAM_ROOM, type MockGroup, type Scale } from "@/lib/exam-room";
import { openPreview } from "@/lib/exam-preview";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { CATEGORY_LABEL } from "@/lib/labels";
import type { MockAvailability, MockBlueprint } from "@/lib/practice-schemas";
import type { Category } from "@/lib/schemas";
import { EXAM_CENTER_TEXT } from "./exam-center-text";
import { CardTitle, Choices, OpenExam, Row, SwitchRow } from "./exam-controls";
import { enterFullscreen, exitFullscreen } from "./fullscreen";
import { useExamAccess, useExamSettings, useMockAvailability, useMockBlueprints, useRoomData, useStartExam } from "./use-exam";
import "./exam-room.css";
import "./jlpt-simulation.css";

const k = (s: string) => s as I18nKey;
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
const SECTION_ICON: Record<string, LucideIcon> = { lk_reading: FileText, vocab: Type, grammar_reading: BookOpen, listening: Headphones };
const BEFORE = ["internet", "headphones", "fullscreen", "stay", "autosave"] as const;
const RULES = ["sections", "timer", "leave", "audio", "answers", "result"] as const;

export function JlptSetup() {
  const { t } = useI18n();
  const params = useSearchParams();
  const asked = Number(params.get("level"));
  const access = useExamAccess();
  return (
    <div className="mcl-scope exr sim" data-testid="jlpt-setup">
      <div className="mcl-crumbs">
        <ClassBackButton fallback="/exam" />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href="/exam">{SMART_EXAM_ROOM}</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">{t("jlptSim.setupTitle")}</strong>
        </nav>
      </div>
      {access.loading ? <Skeleton className="h-96 w-full" /> : access.access ? <SetupForm key={asked} asked={asked >= 1 && asked <= 5 ? asked : null} /> : <StudentGateNotice />}
    </div>
  );
}

type Source = "bank" | "auto" | "document";

function SetupForm({ asked }: { asked: number | null }) {
  const { t, locale } = useI18n();
  const [settings] = useExamSettings();
  const data = useRoomData(true);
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
  const [replay, setReplay] = useState<"once" | "free">("once");
  const [pickedUnverified, setUnverified] = useState<boolean | null>(null);
  const unverified = pickedUnverified ?? settings.unverified;
  const [unleveled, setUnleveled] = useState(false);
  const [pickedAi, setAi] = useState<boolean | null>(null);
  const ai = pickedAi ?? settings.aiAnalysis;
  const [rules, setRules] = useState(false);
  const { busy, start } = useStartExam();
  const router = useRouter();
  const { user } = useAuth();

  const scope = {
    level,
    source,
    folder_ids: source === "bank" ? folders : [],
    source_document_id: (source === "document" && doc) || null,
    audio_folder_id: audio || null,
    include_unverified_keys: unverified,
    include_unleveled: unleveled,
  };
  // Sumber dokumen tanpa dokumen terpilih ditolak server: daftar dokumennya diambil dari sumber bank
  const needDoc = source === "document" && !doc;
  const avail = useMockAvailability(needDoc ? { ...scope, source: "bank" } : scope);
  const blueprints = useMockBlueprints(true);
  const bp = blueprints?.find((b) => b.level === level);
  const cats = groupCategories(groups);
  const custom = customTime ? Number(minutes) : null;
  const badTime = custom !== null && !(custom >= 5 && custom <= 300);
  const plan = avail && !needDoc ? mockPlan(avail, cats, scale, badTime ? null : custom) : null;
  const failed = avail === null || blueprints === null;
  const blocker = failed
    ? t("practice.poolError")
    : !groups.length
      ? t("mock.needGroup")
      : needDoc
        ? t("mock.needDoc")
        : badTime
          ? t("mock.customInvalid")
          : plan && plan.total < MIN_MOCK_QUESTIONS
            ? t("mock.needMin", { n: plan.total })
            : null;

  // Soal nyata belum cukup: akun official tetap masuk ke ruang yang sama dengan soal contoh (docs/123)
  const sample = user?.role === "admin" && !failed && !!groups.length && !needDoc && !badTime && !!plan && plan.total < MIN_MOCK_QUESTIONS;

  // Folder dan dokumen milik level lama tidak berlaku di level baru
  const pickLevel = (l: number) => {
    setPickedLevel(l);
    setFolders([]);
    setDoc("");
  };
  const begin = async () => {
    if (sample) return router.push(openPreview({ type: "jlpt", level, title: "", cats, minutes: 0 }));
    enterFullscreen(); // harus langsung dari klik, sebelum menunggu server
    const ok = await start({ type: "jlpt", body: { ...scope, categories: cats, scale, custom_minutes: custom, ai_analysis: ai, audio_replay: replay } });
    if (!ok) exitFullscreen();
  };

  return (
    <>
      <OpenExam sessions={data.sessions} />
      <div className="sim-grid">
        <div className="exr-stack">
          <header className="sim-heading">
            <ClipboardCheck className="exr-heading__icon" aria-hidden />
            <div>
              <h1>{t("jlptSim.setupTitle")}</h1>
              <p lang="ja">日本語能力試験 模擬試験</p>
            </div>
            <div className="sim-only">
              <b>{t("jlptSim.practiceOnly")}</b>
              <p>
                <Info aria-hidden /> {t("jlptSim.notOfficial")}
              </p>
            </div>
          </header>

          <section className="mcl-card exr-card sim-level" aria-labelledby="sim-level">
            <h2 id="sim-level">
              <Layers aria-hidden /> {t("mock.step1")}
            </h2>
            <Choices label={t("mock.step1")} options={LEVELS} value={level} onPick={pickLevel} text={(l) => `N${l}`} testId="setup-level" />
          </section>

          <section className="mcl-card exr-card" aria-labelledby="sim-structure" data-testid="sim-structure">
            <CardTitle id="sim-structure" icon={List}>
              {t("jlptSim.structure", { n: level })}
            </CardTitle>
            {!bp ? <Pending failed={failed} /> : <Structure bp={bp} plan={plan} />}
          </section>

          <section className="mcl-card exr-card" aria-labelledby="sim-format" data-testid="sim-format">
            <CardTitle id="sim-format" icon={ChartColumn}>
              {t("jlptSim.format")}
            </CardTitle>
            {blueprints ? <FormatTable blueprints={blueprints} level={level} /> : <Pending failed={failed} />}
          </section>

          <details className="mcl-card exr-card sim-options" data-testid="sim-options">
            <summary>
              <Settings2 aria-hidden />
              <span>
                <b>{t("mock.advanced")}</b>
                <small>{t("jlptSim.optionsNote")}</small>
              </span>
            </summary>
            <Row title={t("mock.scaleLabel")}>
              <Choices label={t("mock.scaleLabel")} options={Object.keys(SCALES) as Scale[]} value={scale} onPick={setScale} text={(s) => t("mock.scaleOption", { label: t(k(`mock.scale_${s}`)), pct: SCALES[s] * 100 })} testId="setup-scale" />
            </Row>
            <Row title={t("mock.fmtSub")}>
              <div className="exr-checks">
                {MOCK_GROUPS.map((g) => (
                  <label key={g.key}>
                    <input type="checkbox" checked={groups.includes(g.key)} onChange={() => setGroups(toggle(groups, g.key))} />
                    <b lang="ja">{g.ja}</b> {t(k(`mock.group_${g.key}`))}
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
            <Row title={t("jlptSim.replay")}>
              <Choices label={t("jlptSim.replay")} options={["once", "free"] as const} value={replay} onPick={setReplay} text={(x) => t(k(`jlptSim.replay_${x}`))} testId="setup-replay" />
            </Row>
            <Row title={t("mock.step2")} note={t(k(source === "auto" ? "mock.autoNote" : `mock.src_${source}_desc`), { n: level })}>
              <Choices label={t("mock.step2")} options={["bank", "auto", "document"] as const} value={source} onPick={setSource} text={(s) => t(k(`mock.src_${s}`))} testId="setup-source" />
            </Row>
            {avail && <SourceDetail avail={avail} source={source} folders={folders} onFolder={(id) => setFolders(toggle(folders, id))} doc={doc} onDoc={setDoc} />}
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
            <SwitchRow checked={ai} onChange={setAi} title={t("mock.aiTitle")} note={t("mock.aiNote")} />
            <SwitchRow checked={unverified} onChange={setUnverified} title={t("mock.unverifiedTitle")} note={t("mock.unverifiedNote")} />
            <SwitchRow checked={unleveled} onChange={setUnleveled} title={t("mock.unleveledTitle")} note={t("mock.unleveledNote")} />
          </details>
        </div>

        <aside className="exr-stack">
          <section className="mcl-card exr-card" aria-labelledby="sim-summary" data-testid="setup-summary">
            <CardTitle id="sim-summary" icon={ClipboardCheck}>
              {t("jlptSim.summary")}
            </CardTitle>
            <dl className="sim-facts">
              <Fact icon={GraduationCap} label={t("mock.colLevel")}>
                <b className="sim-chip">N{level}</b>
              </Fact>
              <Fact icon={Layers} label={t("jlptSim.timedSections")}>
                {plan ? t("jlptSim.sectionsN", { n: plan.rows.filter((r) => r.got).length }) : "…"}
              </Fact>
              <Fact icon={Clock} label={t("jlptSim.answerTime")}>
                <span data-testid="setup-minutes">{plan ? t("mock.minutes", { n: plan.minutes }) : "…"}</span>
              </Fact>
              <Fact icon={FileText} label={t("jlptSim.questionCount")}>
                <span data-testid="setup-got">{plan ? plan.total : "…"}</span>
              </Fact>
              <Fact icon={Monitor} label={t("examRoom.mode")}>
                {t("jlptSim.mode")}
              </Fact>
            </dl>
            {plan && bp && <SummaryNotes plan={plan} official={bp.official_total_minutes} custom={customTime} avail={avail} unleveled={unleveled} />}
          </section>

          <section className="mcl-card exr-card" aria-labelledby="sim-before">
            <CardTitle id="sim-before" icon={ClipboardCheck}>
              {t("jlptSim.before")}
            </CardTitle>
            <ul className="sim-checks">
              {BEFORE.map((x) => (
                <li key={x}>
                  <CircleCheck aria-hidden /> {t(k(`jlptSim.before_${x}`))}
                </li>
              ))}
            </ul>
          </section>

          <section className="mcl-card exr-card sim-actions">
            <button type="button" className="exr-btn" onClick={begin} disabled={busy || !plan || (!!blocker && !sample)} data-testid="setup-start">
              {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Play aria-hidden />} {t("jlptSim.start", { n: level })} <ArrowRight aria-hidden />
            </button>
            <button type="button" className="sim-outline" onClick={() => setRules(true)} data-testid="setup-rules">
              <BookOpen aria-hidden /> {t("jlptSim.rules")}
            </button>
            <p className="mcl-note" aria-live="polite" data-testid="setup-note">
              {blocker ?? t("mock.estimateNote")} {sample && EXAM_CENTER_TEXT[locale].sampleOpen}
            </p>
          </section>
        </aside>
      </div>

      <Dialog open={rules} onOpenChange={setRules}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("jlptSim.rules")}</DialogTitle>
            <DialogDescription>{t("jlptSim.notOfficial")}</DialogDescription>
          </DialogHeader>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed" data-testid="rules-list">
            {RULES.map((x) => (
              <li key={x}>{t(k(x === "audio" ? `jlptSim.rule_audio_${replay}` : `jlptSim.rule_${x}`))}</li>
            ))}
            {bp && (
              <li>
                {t("mock.passRule", {
                  pass: bp.pass_total,
                  max: bp.total_max,
                  mins: bp.scoring_sections.map((s) => s.min).join("/"),
                  names: bp.scoring_sections.map((s) => s.title.replace(/（.*）/, "")).join(", "),
                })}
              </li>
            )}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}

type Plan = ReturnType<typeof mockPlan>;

function Pending({ failed }: { failed: boolean }) {
  const { t } = useI18n();
  return failed ? <p className="exr-empty">{t("practice.poolError")}</p> : <div className="exr-skel" aria-busy />;
}

function Structure({ bp, plan }: { bp: MockBlueprint; plan: Plan | null }) {
  const { t } = useI18n();
  return (
    <>
      <ul className="sim-sections">
        {bp.timed_sections.map((s) => {
          const Icon = SECTION_ICON[s.key] ?? FileText;
          const row = plan?.rows.find((r) => r.key === s.key);
          return (
            <li key={s.key} data-testid={`structure-${s.key}`}>
              <span className="sim-sections__icon">
                <Icon aria-hidden />
              </span>
              <div>
                <h3>{t(k(`jlptSim.section.${s.key}`))}</h3>
                {s.key === "listening" ? (
                  <p>{t("jlptSim.audioBased")}</p>
                ) : (
                  <ul className="sim-cats">
                    {s.categories.map((c) => (
                      <li key={c}>
                        <CategoryIcon category={c} />
                        <span>
                          {t(k(`practice.cat_${c}`))}
                          <small lang="ja">({CATEGORY_LABEL[c].ja})</small>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {row && row.got < row.target && <p>{row.on ? t(row.got ? "jlptSim.partial" : "jlptSim.noQuestions", { a: row.got, b: row.target }) : t("jlptSim.sectionOff")}</p>}
              </div>
              <Minutes n={s.official_minutes} />
            </li>
          );
        })}
      </ul>
      <div className="sim-total">
        <Clock aria-hidden />
        <b>{t("jlptSim.totalTime", { n: bp.level })}</b>
        <strong>{t("mock.minutes", { n: bp.official_total_minutes })}</strong>
        <p>
          <Info aria-hidden /> {t("jlptSim.breaks")}
        </p>
      </div>
    </>
  );
}

function CategoryIcon({ category }: { category: Category }) {
  if (category === "kanji")
    return (
      <b className="sim-cats__kanji" lang="ja" aria-hidden>
        字
      </b>
    );
  const Icon = category === "grammar" ? Layers : BookOpen;
  return <Icon aria-hidden />;
}

const Minutes = ({ n }: { n: number }) => {
  const { t } = useI18n();
  return (
    <span className="sim-chip">
      <Clock aria-hidden /> {t("mock.minutes", { n })}
    </span>
  );
};

function FormatTable({ blueprints, level }: { blueprints: MockBlueprint[]; level: number }) {
  const { t } = useI18n();
  return (
    <>
      <table className="exr-table sim-format">
        <thead>
          <tr>
            <th>{t("mock.colLevel")}</th>
            {[1, 2, 3].map((n) => (
              <th key={n}>{t("jlptSim.sectionN", { n })}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {blueprints.map((b) => (
            <tr key={b.level} className={b.level === level ? "is-current" : undefined}>
              <th scope="row">
                <span className="sim-chip">N{b.level}</span>
              </th>
              {[0, 1, 2].map((i) => {
                const s = b.timed_sections[i];
                return (
                  <td key={i} className={s ? undefined : "is-empty"}>
                    {s ? (
                      <div>
                        <span>{t(k(`jlptSim.section.${s.key}`))}</span>
                        <Minutes n={s.official_minutes} />
                      </div>
                    ) : (
                      "-"
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mcl-note">{t("jlptSim.formatNote")}</p>
    </>
  );
}

function Fact({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div>
      <dt>
        <Icon aria-hidden /> {label}
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

function SummaryNotes({ plan, official, custom, avail, unleveled }: { plan: Plan; official: number; custom: boolean; avail: MockAvailability | null | undefined; unleveled: boolean }) {
  const { t } = useI18n();
  const notes = [
    !custom && plan.total > 0 && plan.minutes < official && t("jlptSim.shorter", { n: plan.total, m: official }),
    plan.rows.some((r) => r.key === "listening" && r.on) && !!avail?.listening_without_audio && t("mock.warnNoAudio", { n: avail.listening_without_audio }),
    !!avail?.unleveled && !unleveled && t("mock.warnUnleveled", { n: avail.unleveled }),
  ].filter(Boolean);
  return notes.map((n) => (
    <p key={String(n)} className="exr-warn">
      <TriangleAlert aria-hidden /> {n}
    </p>
  ));
}

function SourceDetail({ avail, source, folders, onFolder, doc, onDoc }: { avail: MockAvailability; source: Source; folders: string[]; onFolder: (id: string) => void; doc: string; onDoc: (id: string) => void }) {
  const { t } = useI18n();
  const n = avail.level;
  if (source === "auto") return null;
  if (source === "document")
    return (
      <Row title={t("mock.docLabel", { n })}>
        <NativeSelect aria-label={t("mock.docLabel", { n })} value={doc} onChange={(e) => onDoc(e.target.value)}>
          <option value="">{avail.documents.length ? t("mock.docPick") : t("mock.noDoc", { n })}</option>
          {avail.documents.map((d) => (
            <option key={d.id} value={d.id}>
              {d.filename} · {t("mock.docQuestions", { n: d.questions })}
            </option>
          ))}
        </NativeSelect>
      </Row>
    );
  return (
    <Row title={t("mock.folderAria")} note={avail.folders.length ? t("mock.folderNote", { n }) : undefined}>
      {avail.folders.length ? (
        <div className="exr-choices">
          {avail.folders.map((f) => (
            <button key={f.id} type="button" aria-pressed={folders.includes(f.id)} onClick={() => onFolder(f.id)}>
              {f.name} ({f.questions})
            </button>
          ))}
        </div>
      ) : (
        <p className="mcl-note">
          {t("mock.noFolder", { n })}{" "}
          <AdminLink href="/resources/content-studio/files" className="underline">
            {t("mock.setFolderLevel")}
          </AdminLink>
        </p>
      )}
    </Row>
  );
}
