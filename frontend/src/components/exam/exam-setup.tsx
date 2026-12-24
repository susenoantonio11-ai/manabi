"use client";

/**
 * Persiapan simulasi JFT, Ujian Kelas, dan Kuis (/exam?tab=mock&type=jft|class|quiz): kategori, level, waktu, kesulitan,
 * dan pemilihan adaptif. Simulasi JLPT punya halaman sendiri, lihat jlpt-setup.tsx (docs/76).
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Clock, Loader2, Play, RotateCcw, SlidersHorizontal, SquareCheckBig } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { CATEGORIES, EXAM_TYPES, examSetupHref, LEVELS, MAX_COUNT, sessionHref, type ExamType } from "@/lib/exam-room";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { localizeTitle } from "@/lib/i18n/server-text";
import { practiceStartHref } from "@/lib/practice-links";
import type { Category } from "@/lib/schemas";
import { CardTitle, ChooseExam } from "./exam-dashboard";
import { JftSetup } from "./jft-setup";
import { useAvailability, useExamSettings, useJftPool, useQuestionPool, useStartExam, type JftPool, type RoomData } from "./use-exam";

const k = (s: string) => s as I18nKey;
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export function ExamSetup({ type: asked, level, category, data }: { type: ExamType | null; level: number | null; category: Category | null; data: RoomData }) {
  const { t } = useI18n();
  const router = useRouter();
  const [settings] = useExamSettings();
  const [picked, setPicked] = useState<ExamType | null>(asked);
  const type = picked ?? settings.type;
  return (
    <div className="exr-stack" data-testid="exam-setup">
      <OpenExam sessions={data.sessions} />
      {type === "jlpt" ? (
        <ChooseExam />
      ) : (
        <>
          <Choices
            label={t("examRoom.type")}
            options={EXAM_TYPES}
            value={type}
            onPick={(x) => (x === "jlpt" ? router.push(examSetupHref(x)) : setPicked(x))}
            text={(x) => t(k(`examRoom.types.${x}`))}
            testId="setup-type"
          />
          <Setup key={type} type={type} level={level} category={category} />
        </>
      )}
    </div>
  );
}

/** Ujian yang belum selesai, dengan tombol untuk melanjutkan. */
export function OpenExam({ sessions }: { sessions: RoomData["sessions"] }) {
  const { t } = useI18n();
  const open = sessions?.find((s) => s.status === "in_progress");
  if (!open) return null;
  return (
    <p className="exr-notice" role="status" data-testid="exam-open">
      <Clock aria-hidden />
      <span>
        <b>{t("mock.inProgressTitle")}.</b> {t("mock.inProgressBody", { title: localizeTitle(open.title), a: open.answered, b: open.total_questions })}
      </span>
      <Link href={sessionHref(open)} className="exr-more">
        {t("mock.continue")} <ArrowRight aria-hidden />
      </Link>
    </p>
  );
}

type SetupProps = { type: Exclude<ExamType, "jlpt">; level: number | null; category: Category | null };

/** Simulasi JFT memakai buku soal yang ditayangkan admin. Selama belum ada, soal diambil dari materi JFT seperti sebelumnya. */
function Setup(props: SetupProps) {
  const jft = useJftPool(props.type === "jft");
  if (props.type !== "jft") return <QuestionSetup {...props} jft={null} />;
  if (jft === undefined) return <Skeleton className="h-72 w-full" />;
  return jft?.room ? <JftSetup pool={jft} room={jft.room} /> : <QuestionSetup {...props} jft={jft} />;
}

// ------------------------------------------------------------------ simulasi JFT dari materi, Class Exam, Quiz

function QuestionSetup({ type, level: askedLevel, category, jft }: SetupProps & { jft: JftPool | null }) {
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

export function StartButton({ busy, disabled, note, onClick }: { busy: boolean; disabled: boolean; note: string; onClick: () => void }) {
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
