"use client";

/** Semua program yang diikuti siswa, dengan syarat lulus dan sertifikatnya. Bentuknya satu untuk program apa pun (docs/136). */
import { ArrowRight, Check, Printer } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { fill } from "@/components/course/jlpt-text";
import { api, ApiError } from "@/lib/api";
import { INTL_LOCALE, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { certificateSchema, formatDay, type Certificate, type ProgramProgress, type Report } from "@/lib/my-learning";
import { PROGRAM_HREF, type ProgramSlug } from "@/lib/programs";
import type { Category } from "@/lib/schemas";
import { CertificateFront, CertificateSheets, sampleCertificate } from "./certificate-sheets";
import { PAPER_TEXT } from "./paper-text";
import { usePrint } from "./print";
import { Zoom } from "./report-panel";
import { programLabel } from "./report-sheets";
import type { MyLearningText } from "./text";

const STEP: Record<string, string> = { N5: "始", N4: "歩", N3: "登", N2: "望", N1: "頂" };
const TILE: Record<string, string> = { jlpt: "試", jft: "暮", daily: "話", business: "仕", kanji: "漢" };
const KATAKANA = /^[ァ-ヺ・ー\s=＝]+$/;

type Props = { T: MyLearningText; locale: AuthLocale; programs: ProgramProgress[]; student: Report["student"]; today: string; onIssued: (id: string, c: Certificate) => void };

export function ProgramList(props: Props) {
  const { T, programs } = props;
  const P = T.prog;
  return (
    <section className="jh-sec" id="program" aria-labelledby="ml-prog-title" data-testid="programs">
      <div className="jh-head">
        <h2 id="ml-prog-title" className="jh-serif jh-h2 is-small">
          {P.title}
        </h2>
        <p>{P.body}</p>
      </div>
      {programs.length ? (
        <ul className="ml-progs">
          {programs.map((p) => (
            <ProgramItem key={p.enrollment_id} p={p} {...props} />
          ))}
        </ul>
      ) : (
        <div className="ml-empty">
          <b>{P.none}</b>
          <p>{P.noneBody}</p>
        </div>
      )}
      <p className="ml-more">
        <span>{programs.length ? P.another : ""}</span>
        <Link href="/program" className="ml-btn">
          {P.all}
        </Link>
      </p>
    </section>
  );
}

function ProgramItem({ p, T, locale, student, today, onIssued }: Props & { p: ProgramProgress }) {
  const P = T.prog;
  const intl = INTL_LOCALE[locale];
  const [show, setShow] = useState<"certificate" | "sample" | null>(null);
  const name = programLabel(locale, p);
  const met = p.requirements.filter((r) => r.met).length;
  const certificate = p.certificate;
  const shown = show === "sample" ? sampleCertificate(p, student, today) : certificate;
  const { print, printing, sheet } = usePrint(() => certificate && <CertificateSheets certificate={certificate} locale={locale} />, `${P.cert} ${student.name} ${name}`);
  return (
    <li data-testid={`program-${p.program}`}>
      <span className="ml-tile" lang="ja" aria-hidden>
        {(p.program === "jlpt" && p.level && STEP[p.level]) || TILE[p.program] || "学"}
      </span>
      <div className="ml-prog-name">
        <h3 className="jh-serif">{name}</h3>
        <p>
          {fill(P.since, { x: formatDay(p.started_on, intl, { day: "numeric", month: "long", year: "numeric" }) })}
          <br />
          {fill(P.lessons, { n: p.lessons })}
        </p>
        <Link href={PROGRAM_HREF[p.program as ProgramSlug] ?? "/program"} className="ml-btn">
          {P.go} <ArrowRight aria-hidden />
        </Link>
      </div>
      <div className="ml-bars">
        {p.materials
          .filter((m) => m.total)
          .map((m) => (
            <div key={m.key}>
              <span>{m.key === "package" ? P.package : PAPER_TEXT[locale].subject[m.key as Category]}</span>
              <i>
                <u style={{ width: `${(m.done * 100) / m.total}%` }} />
              </i>
              <b>
                {m.done.toLocaleString(intl)}/{m.total.toLocaleString(intl)}
              </b>
            </div>
          ))}
        {!p.total && <p>{P.noMaterial}</p>}
      </div>
      <div className="ml-cert">
        {certificate ? (
          <button type="button" className="ml-thumb" onClick={() => setShow("certificate")} aria-label={`${P.view}, ${name}`} data-testid="cert-view">
            <CertificateFront certificate={certificate} locale={locale} />
          </button>
        ) : null}
        <h4>
          {P.cert} <span>{certificate ? certificate.number : fill(P.certMet, { a: met, b: p.requirements.length })}</span>
        </h4>
        {!certificate && (
          <ul>
            {p.requirements.map((r) => (
              <li key={r.key} className={r.met ? "is-met" : undefined} data-testid={`need-${r.key}`}>
                <i role="img" aria-label={r.met ? P.met : P.notMet}>
                  {r.met && <Check aria-hidden />}
                </i>
                <span>{fill(P.need[r.key], { n: r.need })}</span>
                <b>{r.reason ? fill(P.why[r.reason], { a: r.done, b: r.total }) : fill(P.value[r.key], { v: r.value ?? 0, a: r.done.toLocaleString(intl), b: r.total.toLocaleString(intl) })}</b>
              </li>
            ))}
          </ul>
        )}
        {!certificate && p.eligible && <IssueForm T={T} id={p.enrollment_id} today={today} onIssued={(c) => onIssued(p.enrollment_id, c)} />}
        <div className="jh-row">
          {certificate ? (
            <>
              <button type="button" className="ml-btn is-red" onClick={print} disabled={printing} data-testid="cert-pdf">
                <Printer aria-hidden /> {P.pdf}
              </button>
              <a className="ml-btn" href={`/sertifikat/${certificate.code}`} target="_blank" rel="noopener">
                {P.open}
              </a>
            </>
          ) : (
            <button type="button" className="ml-btn" onClick={() => setShow("sample")} data-testid="cert-sample">
              {P.sample}
            </button>
          )}
        </div>
      </div>
      {show && shown && (
        <Zoom label={show === "sample" ? P.sample : P.view} close={T.report.close} onClose={() => setShow(null)}>
          <CertificateSheets certificate={shown} locale={locale} sample={show === "sample"} />
        </Zoom>
      )}
      {sheet}
    </li>
  );
}

function IssueForm({ T, id, today, onIssued }: { T: MyLearningText; id: string; today: string; onIssued: (c: Certificate) => void }) {
  const P = T.prog;
  const [kana, setKana] = useState("");
  const [birth, setBirth] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!KATAKANA.test(kana.trim())) return setError(P.kanaBad);
    setBusy(true);
    setError(null);
    try {
      onIssued(await api("/my-learning/certificates", certificateSchema, { method: "POST", body: { enrollment_id: id, name_kana: kana.trim(), birth_date: birth || null } }));
    } catch (err) {
      setError(fill(P.failed, { x: err instanceof ApiError ? err.message : "" }));
      setBusy(false);
    }
  };
  return (
    <form onSubmit={send} className="ml-issue" data-testid="cert-form">
      <p>
        <b>{P.ready}</b>
      </p>
      <label>
        {P.kana}
        <input value={kana} onChange={(e) => setKana(e.target.value)} lang="ja" maxLength={60} required aria-describedby={`kana-${id}`} data-testid="cert-kana" />
      </label>
      <p id={`kana-${id}`} className="ml-note">
        {P.kanaHint}
      </p>
      <label>
        {P.birth}
        <input type="date" value={birth} min="1900-01-01" max={today} onChange={(e) => setBirth(e.target.value)} />
      </label>
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="ml-btn is-red" disabled={busy} data-testid="cert-issue">
        {busy ? P.issuing : P.issue}
      </button>
    </form>
  );
}
