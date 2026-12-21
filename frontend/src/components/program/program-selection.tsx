"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  AlertCircle, ArrowLeft, BookOpen, Briefcase, Check, ChevronRight, CircleCheck, Clock, GraduationCap, Headset,
  IdCard, LayoutGrid, Layers, Plus, ScrollText, Trophy, UserRound, X,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { useStudent } from "@/components/portal/student-session";
import { Spinner } from "@/components/ui/spinner";
import { api, ApiError } from "@/lib/api";
import { ENROLL_TEXT, fill } from "@/lib/enroll-i18n";
import { useI18n } from "@/lib/i18n/auth-i18n";
import {
  catalogSchema, enrollResultSchema, formatIdr, isProgramSlug, myEnrollmentsSchema, PROGRAM_ART, PROGRAM_HREF, PROGRAM_LEVELS,
  PROGRAM_TEXT, type EnrollResult, type MyEnrollments, type Program, type ProgramFilter, type ProgramSlug,
} from "@/lib/programs";
import { cn } from "@/lib/utils";
import "./enroll.css";

type Step = 1 | 2 | 3 | 4;
type Draft = { level: string; packageId: string; fullName: string; target: string; password: string; confirm: string };
const EMPTY_DRAFT: Draft = { level: "", packageId: "", fullName: "", target: "", password: "", confirm: "" };

const PROGRAM_ICON: Record<ProgramSlug, ReactNode> = {
  jlpt: <Trophy />,
  daily: <BookOpen />,
  jft: <ScrollText />,
  business: <Briefcase />,
  kanji: <span className="pg-kanji-icon" lang="ja">漢</span>,
};
const FILTER_ICON: Record<ProgramFilter, ReactNode> = {
  all: <LayoutGrid />,
  exam: <GraduationCap />,
  skill: <BookOpen />,
  pro: <Briefcase />,
};
const FILTERS: ProgramFilter[] = ["all", "exam", "skill", "pro"];

/**
 * Pilih Program Belajar (paket Program Selection 2026-12-21, docs/57). Empat langkah:
 * Pilih Program -> Lengkapi Data -> Konfirmasi -> Selesai. Katalog publik dari GET /programs; enrollment
 * lewat POST /programs/enroll (identitas dari sesi, status dan Student ID ditentukan backend).
 */
export function ProgramSelection() {
  const { locale } = useI18n();
  const T = ENROLL_TEXT[locale].program;
  const router = useRouter();
  const params = useSearchParams();
  const { status: authStatus } = useAuth();
  const student = useStudent();
  const authed = authStatus === "authenticated";

  const [catalog, setCatalog] = useState<Program[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [mine, setMine] = useState<MyEnrollments | null>(null);
  const [filter, setFilter] = useState<ProgramFilter>("all");
  const [detail, setDetail] = useState<ProgramSlug | null>(null);
  const [step, setStep] = useState<Step>(1);
  const [picked, setPicked] = useState<ProgramSlug | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [result, setResult] = useState<EnrollResult | null>(null);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = `${T.metaTitle} · MANABI`;
  }, [T]);

  const loadCatalog = useCallback(async () => {
    setLoadError(false);
    try {
      setCatalog((await api("/programs", catalogSchema)).filter((p) => isProgramSlug(p.slug)));
    } catch {
      setLoadError(true);
    }
  }, []);
  const loadMine = useCallback(async () => {
    if (!authed) return setMine(null);
    try {
      setMine(await api("/programs/enrollments", myEnrollmentsSchema));
    } catch {
      setMine(null);
    }
  }, [authed]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- memuat katalog saat halaman dibuka
    void loadCatalog();
  }, [loadCatalog]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- memuat enrollment setelah sesi diketahui
    void loadMine();
  }, [loadMine]);

  const byProgram = useMemo(() => {
    const m = new Map<string, MyEnrollments["enrollments"][number]>();
    for (const e of mine?.enrollments ?? []) {
      if (["active", "payment_pending", "pending"].includes(e.status) && !m.has(e.program)) m.set(e.program, e);
    }
    return m;
  }, [mine]);

  const go = useCallback((s: Step) => {
    setStep(s);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const pick = useCallback(
    (slug: ProgramSlug) => {
      setDetail(null);
      if (!authed) {
        // Pengunjung tanpa akun: daftar dulu, lalu kembali ke program yang sama
        router.push(`/register?next=${encodeURIComponent(`/program?pick=${slug}`)}`);
        return;
      }
      setPicked(slug);
      setDraft((d) => ({ ...EMPTY_DRAFT, fullName: d.fullName, target: d.target }));
      setResult(null);
      go(2);
    },
    [authed, go, router],
  );

  // Kembali dari Daftar/Login dengan ?pick=slug: langsung ke langkah Lengkapi Data
  const pickParam = params.get("pick");
  const pickHandled = useRef(false);
  useEffect(() => {
    if (pickHandled.current || !authed || !catalog || !isProgramSlug(pickParam)) return;
    pickHandled.current = true;
    pick(pickParam);
  }, [authed, catalog, pickParam, pick]);

  const program = picked ? catalog?.find((p) => p.slug === picked) ?? null : null;
  const visible = (catalog ?? []).filter((p) => filter === "all" || p.category === filter);

  return (
    <div className="pg md-scope" ref={topRef} data-testid="program-selection">
      <header className="pg-top">
        <button
          type="button"
          className="pg-back"
          onClick={() => (step > 1 && step < 4 ? go((step - 1) as Step) : window.history.length > 1 ? router.back() : router.push("/"))}
        >
          <ArrowLeft className="size-4" aria-hidden /> {T.back}
        </button>
        <ol className="pg-progress" aria-label={T.progress}>
          {T.stepNames.map((name, i) => {
            const n = (i + 1) as Step;
            return (
              <li key={name} className={cn(n === step && "is-current", n < step && "is-done")} aria-current={n === step ? "step" : undefined}>
                <span className="pg-progress-num" aria-hidden>
                  {n < step ? <Check className="size-3.5" /> : n}
                </span>
                <span>{name}</span>
              </li>
            );
          })}
        </ol>
      </header>

      <div className="pg-layout">
        <div className="pg-main">
          {step === 1 && (
            <>
              <section className="pg-intro">
                <p className="pg-eyebrow">{T.eyebrow}</p>
                <h1>{T.title}</h1>
                <p>{T.lead}</p>
                {!authed && authStatus !== "loading" && (
                  <p className="pg-note" data-testid="program-login-note">
                    <UserRound className="size-4 shrink-0" aria-hidden /> {T.loginFirst}{" "}
                    <Link href="/login?next=%2Fprogram" className="pg-inline-link">{ENROLL_TEXT[locale].auth.submitLogin}</Link>
                  </p>
                )}
              </section>

              {mine?.student && (
                <p className="pg-mine" data-testid="program-student-id">
                  <IdCard className="size-4" aria-hidden /> {T.studentId}: <strong>{mine.student.student_id}</strong>
                </p>
              )}

              <div className="pg-filters" role="group" aria-label={T.filtersLabel}>
                {FILTERS.map((f) => (
                  <button key={f} type="button" className="pg-filter" aria-pressed={filter === f} onClick={() => setFilter(f)} data-testid={`filter-${f}`}>
                    <span aria-hidden>{FILTER_ICON[f]}</span>
                    {T.filters[f]}
                  </button>
                ))}
              </div>

              {loadError ? (
                <div className="pg-state" role="alert">
                  <AlertCircle className="size-5" aria-hidden /> {T.error}
                  <button type="button" className="pg-btn pg-btn-outline" onClick={() => void loadCatalog()}>
                    {T.retry}
                  </button>
                </div>
              ) : !catalog ? (
                <div className="pg-state" aria-busy="true">
                  <Spinner /> {T.loading}
                </div>
              ) : visible.length === 0 ? (
                <div className="pg-state">{T.empty}</div>
              ) : (
                <ul className="pg-cards" data-testid="program-cards">
                  {visible.map((p) => {
                    const slug = p.slug as ProgramSlug;
                    const e = byProgram.get(slug);
                    return (
                      <li key={slug}>
                        <ProgramCard
                          slug={slug}
                          program={p}
                          enrolledStatus={e?.status}
                          onDetail={() => setDetail(slug)}
                          onPick={() => pick(slug)}
                        />
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}

          {step === 2 && program && picked && (
            <DataStep
              slug={picked}
              program={program}
              draft={draft}
              setDraft={setDraft}
              studentId={mine?.student?.student_id ?? student.status?.student?.student_id ?? null}
              defaultName={mine?.student?.full_name ?? ""}
              onBack={() => go(1)}
              onNext={() => go(3)}
            />
          )}

          {step === 3 && program && picked && (
            <ConfirmStep
              slug={picked}
              program={program}
              draft={draft}
              hasStudentId={!!mine?.student}
              studentName={mine?.student?.full_name ?? null}
              onBack={() => go(2)}
              onDone={(r) => {
                setResult(r);
                go(4);
                void loadMine();
                void student.reload();
              }}
            />
          )}

          {step === 4 && result && picked && (
            <DoneStep
              slug={picked}
              result={result}
              onAnother={() => {
                setPicked(null);
                setResult(null);
                go(1);
              }}
            />
          )}
        </div>

        <aside className="pg-aside">
          <section className="pg-panel" aria-labelledby="pg-flow-title">
            <h2 id="pg-flow-title">{T.flowTitle}</h2>
            <ol className="pg-flow">
              {T.flow.map((f, i) => {
                const n = (i + 1) as Step;
                const done = n < step || (n === 4 && step === 4 && result?.enrollment.status === "active");
                return (
                  <li key={f.title} className={cn(done && "is-done", n === step && "is-current")}>
                    <span className="pg-flow-icon" aria-hidden>
                      {done ? <Check className="size-4" /> : [<Layers key={0} />, <UserRound key={1} />, <CircleCheck key={2} />, <IdCard key={3} />][i]}
                    </span>
                    <span>
                      <strong>{f.title}</strong>
                      <span>{f.body}</span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
          <section className="pg-panel pg-help" aria-labelledby="pg-help-title">
            <Headset className="pg-help-icon" aria-hidden />
            <div>
              <h2 id="pg-help-title">{T.helpTitle}</h2>
              <p>{T.helpBody}</p>
              <Link href="/#pendamping" className="pg-btn pg-btn-outline">
                {T.helpCta}
              </Link>
            </div>
          </section>
        </aside>
      </div>

      {detail && catalog && (
        <DetailDialog
          slug={detail}
          program={catalog.find((p) => p.slug === detail)!}
          enrolledStatus={byProgram.get(detail)?.status}
          onClose={() => setDetail(null)}
          onPick={() => pick(detail)}
        />
      )}
    </div>
  );
}

function ProgramImage({ slug, sizes }: { slug: ProgramSlug; sizes: string }) {
  const { locale } = useI18n();
  const art = PROGRAM_ART[slug];
  return (
    // Gambar program milik user, tampil utuh (object-fit contain), srcset native, tidak diperbesar
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`${art.base}-640.webp`}
      srcSet={`${art.base}-640.webp 640w, ${art.base}-960.webp 960w, ${art.base}-full.webp ${art.full}w`}
      sizes={sizes}
      alt={PROGRAM_TEXT[locale][slug].name}
      loading="lazy"
      decoding="async"
      className="pg-card-img"
    />
  );
}

function StatusBadge({ status }: { status?: string }) {
  const { locale } = useI18n();
  const T = ENROLL_TEXT[locale].program;
  if (status === "active") return <span className="pg-badge is-active"><CircleCheck className="size-3.5" aria-hidden /> {T.enrolled}</span>;
  if (status === "payment_pending" || status === "pending") return <span className="pg-badge"><Clock className="size-3.5" aria-hidden /> {T.waiting}</span>;
  return null;
}

function ProgramCard({ slug, program, enrolledStatus, onDetail, onPick }: {
  slug: ProgramSlug; program: Program; enrolledStatus?: string; onDetail: () => void; onPick: () => void;
}) {
  const { locale } = useI18n();
  const T = ENROLL_TEXT[locale].program;
  const text = PROGRAM_TEXT[locale][slug];
  return (
    <article className="pg-card" data-testid={`program-card-${slug}`}>
      <div className="pg-card-art">
        <ProgramImage slug={slug} sizes="(min-width: 1280px) 300px, (min-width: 720px) 45vw, 92vw" />
        <span className="pg-card-icon" aria-hidden>
          {PROGRAM_ICON[slug]}
        </span>
        <StatusBadge status={enrolledStatus} />
      </div>
      <div className="pg-card-body">
        <h2 className={cn(text.name.length > 26 && "is-long")}>{text.name}</h2>
        <p>{text.body}</p>
        {program.has_levels && (
          <ul className="pg-levels" aria-label={T.detailLevels}>
            {PROGRAM_LEVELS.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        )}
      </div>
      <footer className="pg-card-foot">
        <button type="button" className="pg-detail" onClick={onDetail} data-testid={`program-detail-${slug}`}>
          {T.detail} <ChevronRight className="size-4" aria-hidden />
        </button>
        {enrolledStatus === "active" ? (
          <Link href={PROGRAM_HREF[slug]} className="pg-btn pg-btn-primary pg-btn-sm">
            {T.open}
          </Link>
        ) : (
          <button type="button" className="pg-btn pg-btn-primary pg-btn-sm" onClick={onPick} disabled={!!enrolledStatus} data-testid={`program-pick-${slug}`}>
            <Plus className="size-4" aria-hidden /> {T.pick}
          </button>
        )}
      </footer>
    </article>
  );
}

function CostLine({ program }: { program: Program }) {
  const { locale } = useI18n();
  const T = ENROLL_TEXT[locale].program;
  if (program.packages.length === 0) return <>{T.costFree}</>;
  return (
    <ul className="pg-packages">
      {program.packages.map((k) => (
        <li key={k.id}>
          <strong>{k.name}</strong>
          <span>{k.duration_days ? fill(T.duration, { n: k.duration_days }) : T.noDuration}</span>
          <span>{k.is_paid && k.price_idr ? formatIdr(k.price_idr, locale) : T.costFree}</span>
        </li>
      ))}
    </ul>
  );
}

function DetailDialog({ slug, program, enrolledStatus, onClose, onPick }: {
  slug: ProgramSlug; program: Program; enrolledStatus?: string; onClose: () => void; onPick: () => void;
}) {
  const { locale } = useI18n();
  const T = ENROLL_TEXT[locale].program;
  const text = PROGRAM_TEXT[locale][slug];
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} className="pg-dialog" aria-labelledby="pg-dialog-title" onClose={onClose} data-testid="program-dialog">
      <button type="button" className="pg-dialog-close" onClick={() => ref.current?.close()} aria-label={T.close}>
        <X className="size-5" aria-hidden />
      </button>
      <div className="pg-dialog-art">
        <ProgramImage slug={slug} sizes="(min-width: 640px) 560px, 92vw" />
      </div>
      <h2 id="pg-dialog-title">{text.name}</h2>
      <p>{text.body}</p>
      <h3>{T.detailScope}</h3>
      <ul className="pg-scope">
        {text.scope.map((s) => (
          <li key={s}>
            <Check className="size-4" aria-hidden /> {s}
          </li>
        ))}
      </ul>
      {program.has_levels && (
        <>
          <h3>{T.detailLevels}</h3>
          <p>{PROGRAM_LEVELS.join(" · ")}</p>
        </>
      )}
      <h3>{program.packages.length ? T.packages : T.detailCost}</h3>
      <div className="pg-dialog-cost">
        <CostLine program={program} />
      </div>
      <div className="pg-dialog-actions">
        <button type="button" className="pg-btn pg-btn-outline" onClick={() => ref.current?.close()}>
          {T.close}
        </button>
        {enrolledStatus === "active" ? (
          <Link href={PROGRAM_HREF[slug]} className="pg-btn pg-btn-primary">
            {T.open}
          </Link>
        ) : (
          <button type="button" className="pg-btn pg-btn-primary" onClick={onPick} disabled={!!enrolledStatus}>
            <Plus className="size-4" aria-hidden /> {T.pick}
          </button>
        )}
      </div>
    </dialog>
  );
}

function DataStep({ slug, program, draft, setDraft, studentId, defaultName, onBack, onNext }: {
  slug: ProgramSlug; program: Program; draft: Draft; setDraft: (f: (d: Draft) => Draft) => void; studentId: string | null;
  defaultName: string; onBack: () => void; onNext: () => void;
}) {
  const { locale } = useI18n();
  const { user } = useAuth();
  const T = ENROLL_TEXT[locale].program;
  const [errs, setErrs] = useState<Partial<Record<keyof Draft, string>>>({});
  const needStudent = !studentId;
  const set = (k: keyof Draft) => (v: string) => setDraft((d) => ({ ...d, [k]: v }));
  const name = draft.fullName || defaultName || user?.display_name || "";

  function submit(e: FormEvent) {
    e.preventDefault();
    const fe: typeof errs = {};
    if (program.has_levels && !draft.level) fe.level = T.errLevel;
    if (program.packages.length && !draft.packageId) fe.packageId = T.errPackage;
    if (needStudent) {
      if (!name.trim()) fe.fullName = T.errName;
      if (!draft.target) fe.target = T.errLevel;
      if (draft.password.length < 8 || !/[A-Za-z]/.test(draft.password) || !/\d/.test(draft.password)) fe.password = T.errPassword;
      else if (draft.password !== draft.confirm) fe.confirm = T.errConfirm;
    }
    setErrs(fe);
    if (Object.keys(fe).length) return;
    setDraft((d) => ({ ...d, fullName: name.trim() }));
    onNext();
  }

  return (
    <section className="pg-step" aria-labelledby="pg-step-title" data-testid="program-step-data">
      <p className="pg-eyebrow">{PROGRAM_TEXT[locale][slug].name}</p>
      <h1 id="pg-step-title">{T.dataTitle}</h1>
      <p className="pg-step-lead">{T.dataLead}</p>
      <form className="pg-form" onSubmit={submit} noValidate>
        {program.has_levels && (
          <Choice label={T.chooseLevel} error={errs.level} name="level" value={draft.level} onChange={set("level")}
            options={PROGRAM_LEVELS.map((l) => ({ value: l, label: l }))} />
        )}
        {program.packages.length > 0 && (
          <Choice label={T.choosePackage} error={errs.packageId} name="package" value={draft.packageId} onChange={set("packageId")}
            options={program.packages.map((k) => ({
              value: k.id,
              label: `${k.name} · ${k.duration_days ? fill(T.duration, { n: k.duration_days }) : T.noDuration} · ${k.is_paid && k.price_idr ? formatIdr(k.price_idr, locale) : T.costFree}`,
            }))} />
        )}
        {needStudent ? (
          <>
            <TextField id="pg-name" label={T.fullName} value={name} onChange={set("fullName")} error={errs.fullName} autoComplete="name" />
            <Choice label={T.targetLevel} error={errs.target} name="target" value={draft.target} onChange={set("target")}
              options={PROGRAM_LEVELS.map((l) => ({ value: l, label: l }))} />
            <TextField id="pg-password" label={T.sidPassword} type="password" value={draft.password} onChange={set("password")}
              error={errs.password} hint={T.sidPasswordHint} autoComplete="new-password" />
            <TextField id="pg-confirm" label={T.sidConfirm} type="password" value={draft.confirm} onChange={set("confirm")}
              error={errs.confirm} autoComplete="new-password" />
          </>
        ) : (
          <p className="pg-note" data-testid="program-has-sid">
            <IdCard className="size-4 shrink-0" aria-hidden /> {fill(T.haveSid, { id: studentId })}
          </p>
        )}
        <div className="pg-step-actions">
          <button type="button" className="pg-btn pg-btn-outline" onClick={onBack}>
            {T.prev}
          </button>
          <button type="submit" className="pg-btn pg-btn-primary" data-testid="program-data-next">
            {T.next} <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
      </form>
    </section>
  );
}

function ConfirmStep({ slug, program, draft, hasStudentId, studentName, onBack, onDone }: {
  slug: ProgramSlug; program: Program; draft: Draft; hasStudentId: boolean; studentName: string | null; onBack: () => void;
  onDone: (r: EnrollResult) => void;
}) {
  const { locale } = useI18n();
  const T = ENROLL_TEXT[locale].program;
  const [agree, setAgree] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pkg = program.packages.find((k) => k.id === draft.packageId) ?? null;
  const cost = pkg?.is_paid && pkg.price_idr ? formatIdr(pkg.price_idr, locale) : T.costFree;

  async function confirm() {
    if (pending || !agree) return; // cegah kirim ganda
    setPending(true);
    setError(null);
    try {
      const r = await api("/programs/enroll", enrollResultSchema, {
        method: "POST",
        body: {
          program: slug,
          level: program.has_levels ? draft.level : null,
          package_id: pkg?.id ?? null,
          ...(hasStudentId ? {} : { full_name: draft.fullName, target_level: draft.target, password: draft.password }),
        },
      });
      onDone(r);
    } catch (err) {
      const code = err instanceof ApiError ? err.code : "generic";
      setError(T.errors[code] ?? T.errors.generic);
      setPending(false);
    }
  }

  const rows: [string, string][] = [
    [T.sumProgram, PROGRAM_TEXT[locale][slug].name],
    ...(program.has_levels ? [[T.sumLevel, draft.level] as [string, string]] : []),
    ...(pkg ? [[T.sumPackage, pkg.name] as [string, string]] : []),
    [T.sumCost, cost],
    [T.sumName, hasStudentId ? (studentName ?? "") : draft.fullName],
    ...(!hasStudentId ? [[T.sumTarget, draft.target] as [string, string]] : []),
  ];

  return (
    <section className="pg-step" aria-labelledby="pg-step-title" data-testid="program-step-confirm">
      <p className="pg-eyebrow">{PROGRAM_TEXT[locale][slug].name}</p>
      <h1 id="pg-step-title">{T.confirmTitle}</h1>
      <p className="pg-step-lead">{T.confirmLead}</p>
      <dl className="pg-summary">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {error && (
        <p role="alert" className="pg-alert">
          <AlertCircle className="size-4 shrink-0" aria-hidden /> {error}
        </p>
      )}
      <label className="pg-check">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} data-testid="program-agree" />
        <span>{T.agree}</span>
      </label>
      <div className="pg-step-actions">
        <button type="button" className="pg-btn pg-btn-outline" onClick={onBack} disabled={pending}>
          {T.prev}
        </button>
        <button type="button" className="pg-btn pg-btn-primary" onClick={() => void confirm()} disabled={!agree || pending}
          aria-busy={pending} data-testid="program-confirm">
          {pending ? <Spinner /> : <CircleCheck className="size-4" aria-hidden />} {pending ? T.confirming : T.confirm}
        </button>
      </div>
    </section>
  );
}

function DoneStep({ slug, result, onAnother }: { slug: ProgramSlug; result: EnrollResult; onAnother: () => void }) {
  const { locale } = useI18n();
  const T = ENROLL_TEXT[locale].program;
  const name = PROGRAM_TEXT[locale][slug].name;
  const active = result.enrollment.status === "active";
  return (
    <section className="pg-step pg-done" aria-labelledby="pg-step-title" data-testid="program-step-done">
      <span className={cn("pg-done-icon", !active && "is-wait")} aria-hidden>
        {active ? <CircleCheck /> : <Clock />}
      </span>
      <h1 id="pg-step-title">{active ? T.doneTitle : T.doneWaitingTitle}</h1>
      <p className="pg-step-lead">{fill(active ? T.doneActive : T.doneWaiting, { program: name })}</p>
      {!result.created && <p className="pg-note">{T.doneAgain}</p>}
      {result.student && (
        <div className="pg-sid" data-testid="program-new-sid">
          <span>{T.newSid}</span>
          <strong>{result.student.student_id}</strong>
        </div>
      )}
      {result.student_created && <p className="pg-note">{result.email_to ? fill(T.sidEmail, { email: result.email_to }) : T.sidSave}</p>}
      <div className="pg-step-actions">
        <button type="button" className="pg-btn pg-btn-outline" onClick={onAnother}>
          {T.another}
        </button>
        {active ? (
          <Link href={PROGRAM_HREF[slug]} className="pg-btn pg-btn-primary" data-testid="program-open">
            {T.open} <ChevronRight className="size-4" aria-hidden />
          </Link>
        ) : (
          <Link href="/student-portal" className="pg-btn pg-btn-primary">
            {T.toPortal}
          </Link>
        )}
      </div>
    </section>
  );
}

function Choice({ label, name, value, onChange, options, error }: {
  label: string; name: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; error?: string;
}) {
  return (
    <fieldset className="pg-choice" aria-invalid={!!error || undefined}>
      <legend>{label}</legend>
      <div className="pg-choice-row">
        {options.map((o) => (
          <label key={o.value} className={cn("pg-choice-opt", value === o.value && "is-on")}>
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
      {error && <p className="pg-field-err">{error}</p>}
    </fieldset>
  );
}

function TextField({ id, label, value, onChange, error, hint, type = "text", autoComplete }: {
  id: string; label: string; value: string; onChange: (v: string) => void; error?: string; hint?: string; type?: string; autoComplete?: string;
}) {
  return (
    <div className="pg-field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type={type} value={value} autoComplete={autoComplete} onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error || undefined} aria-describedby={error || hint ? `${id}-msg` : undefined} />
      {error ? <p id={`${id}-msg`} className="pg-field-err">{error}</p> : hint ? <p id={`${id}-msg`} className="pg-field-hint">{hint}</p> : null}
    </div>
  );
}
