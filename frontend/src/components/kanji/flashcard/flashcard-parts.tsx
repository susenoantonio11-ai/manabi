"use client";

/** Bagian halaman yang sama di Kanji Flashcard (docs/167) dan Vocabulary Flashcard (docs/171): kepala, tombol mulai, pemberitahuan, jarak ulang, dan hasil. */
import Link from "next/link";
import type { ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { ClassBackButton } from "@/components/layout/page-back";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { ALL, levelName, PackState } from "./flashcard-box";
import { Dots, type Answer } from "./flashcard-deck";
import type { FlashRun } from "./flashcard-run";
import { useFlashText } from "./flashcard-text";

export function Hero({ page, cover }: { page: string; cover: ReactNode }) {
  const { t } = useI18n();
  const T = useFlashText();
  return (
    <section className="kf-hero" aria-labelledby="kf-title">
      <div className="mcl-crumbs">
        <ClassBackButton fallback="/" />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href="/">{t("pageBack.home" as I18nKey)}</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">{page}</strong>
        </nav>
      </div>
      <div className="lp-wrap kf-intro">
        <div>
          <h1 id="kf-title">
            <span>{T.title[0]}</span> <span>{T.title[1]}</span>
          </h1>
          <p className="kf-lead">{T.lead}</p>
        </div>
        {cover}
      </div>
    </section>
  );
}

/** Nama yang tampil di putaran dan hasil. */
export function useDeckName(level: number, pack: string) {
  const T = useFlashText();
  return pack === ALL ? fill(T.deck, { level: levelName(level, T.outside), pack: T.pack.all }) : pack;
}

export function StartRow<C>({ run, amount, name, onStart }: { run: FlashRun<C>; amount: number; name: string; onStart: () => void }) {
  const T = useFlashText();
  const { available, loading, busy, source, inPack } = run;
  const n = Math.min(amount, available);
  return (
    <div className="kf-start">
      <button type="button" className="kf-cta" disabled={!n || loading || busy} onClick={onStart} data-testid="flashcard-start">
        {loading || busy ? T.loading : fill(T.start, { n })}
      </button>
      <p data-testid="flashcard-stock">{fill(available ? T.stock : T.none[source], { pack: name, total: inPack.length, n: available })}</p>
    </div>
  );
}

/** Kartu semua level yang jadwal ulangnya sudah tiba (docs/186), tujuan pengingat di lonceng dan My Learning. Tidak ada = tidak tampil. */
export function DueRow<C>({ run, amount, onStart }: { run: FlashRun<C>; amount: number; onStart: () => void }) {
  const T = useFlashText();
  const { due, loading, busy } = run;
  if (!due) return null;
  return (
    <section className="kf-due" aria-labelledby="kf-due" data-testid="flashcard-due">
      <div>
        <h2 id="kf-due">{fill(T.due.title, { n: due })}</h2>
        <p>{T.due.lead}</p>
      </div>
      <button type="button" className="kf-cta" disabled={loading || busy} onClick={onStart} data-testid="flashcard-due-start">
        {loading || busy ? T.loading : fill(T.repeat, { n: Math.min(amount, due) })}
      </button>
    </section>
  );
}

/** Tempat kotak kartu selama paketnya dimuat, gagal dimuat, atau memang kosong. */
export function EmptyBox({ state, level, onRetry }: { state: { error: boolean } | null; level: number; onRetry: () => void }) {
  const T = useFlashText();
  return (
    <div className="kf-box is-empty" role="status">
      {!state ? (
        T.loading
      ) : state.error ? (
        <>
          {T.failed}{" "}
          <button type="button" className="kf-line" onClick={onRetry}>
            {T.retry}
          </button>
        </>
      ) : (
        fill(T.none.all, { pack: levelName(level, T.outside) })
      )}
    </div>
  );
}

export function Alerts<C>({ run: { failed, unsaved, resend, busy } }: { run: FlashRun<C> }) {
  const T = useFlashText();
  if (!failed && !unsaved) return null;
  return (
    <p className="kf-alert" role="alert" data-testid="flashcard-alert">
      {failed ? T.failed : fill(T.unsaved, { n: unsaved })}{" "}
      {!failed && (
        <button type="button" className="kf-line" onClick={resend} disabled={busy}>
          {T.save}
        </button>
      )}
    </p>
  );
}

/** Kartu yang sering lupa di kiri, jarak ulangnya di kanan. */
export function More<C>({ list, children }: { list: { data: C[] | null; error: boolean } | null; children: (k: C) => ReactNode }) {
  const T = useFlashText();
  return (
    <div className="lp-wrap kf-more">
      <section aria-labelledby="kf-often">
        <h2 id="kf-often">{T.often.title}</h2>
        {list?.data?.length ? (
          <>
            <p>{T.often.lead}</p>
            <div className="kf-tiles is-four" data-testid="flashcard-often">
              {list.data.map(children)}
            </div>
          </>
        ) : (
          <p data-testid="flashcard-often-none">{list?.error ? T.failed : list ? T.often.none : ""}</p>
        )}
      </section>
      <section aria-labelledby="kf-rest">
        <h2 id="kf-rest">{T.rest.title}</h2>
        <p>{T.rest.lead}</p>
        <ol className="kf-steps">
          {T.rest.steps.map(([when, what]) => (
            <li key={when}>
              <b>{when}</b>
              <i aria-hidden />
              <span>{what}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

const oneDecimal = (n: number, locale: string) => n.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Satu kartu kecil yang membuka pelajarannya. */
export function TileLink({ href, answer, newTab, children }: { href: string; answer?: Answer; newTab?: boolean; children: ReactNode }) {
  const { locale } = useI18n();
  const T = useFlashText();
  return (
    <Link href={href} className={`kf-tile${answer && !answer.ok ? " is-no" : ""}`} {...(newTab && { target: "_blank", rel: "noopener" })} data-testid="flashcard-tile">
      {answer && <em>{fill(T.sec, { n: oneDecimal(answer.seconds, locale) })}</em>}
      {children}
    </Link>
  );
}

export function Result<C>({ run, cards, answers, name, note, onRepeat, onNext, children }: { run: FlashRun<C>; cards: C[]; answers: Answer[]; name: string; note: ReactNode; onRepeat: (cards: C[]) => void; onNext: () => void; children: (k: C, answer: Answer) => ReactNode }) {
  const { locale } = useI18n();
  const T = useFlashText();
  const { left, nextPack, inPack, allDue, stop } = run;
  const missed = cards.filter((_, i) => !answers[i].ok);
  const [first, second] = missed.length ? T.mix : T.perfect;
  const vars = { a: cards.length - missed.length, b: missed.length };
  const average = answers.reduce((s, a) => s + a.seconds, 0) / answers.length;
  const next = left > 0 && (
    <button type="button" className={missed.length ? "kf-line" : "kf-cta"} onClick={onNext} data-testid="flashcard-next">
      {fill(T.next, { n: left })}
    </button>
  );
  return (
    <div className="kf-play" data-testid="flashcard-result">
      <div className="lp-wrap kf-bar">
        <button type="button" className="kf-line" onClick={stop} data-testid="flashcard-quit">
          {T.quit}
        </button>
        <span className="kf-name">{name}</span>
        <Dots total={cards.length} answers={answers} now={null} />
        <span className="kf-count">{fill(T.count, { x: cards.length, n: cards.length })}</span>
      </div>
      <div className="lp-wrap kf-result">
        <div>
          <h1>
            <span>{fill(first, vars)}</span> <span>{fill(second, vars)}</span>
          </h1>
          <p className="kf-lead">
            {fill(T.average, { n: oneDecimal(average, locale) })} {missed.length > 0 && T.warm}
          </p>
          {!allDue && inPack.length > 0 && (
            <div className="kf-progress" data-testid="flashcard-progress">
              <b>{name}</b>
              <PackState items={inPack} />
            </div>
          )}
          <Alerts run={run} />
          <div className="kf-go">
            {missed.length > 0 && (
              <button type="button" className="kf-cta" onClick={() => onRepeat(missed)} data-testid="flashcard-repeat">
                {fill(T.repeat, { n: missed.length })}
              </button>
            )}
            {next}
            {nextPack && (
              <button type="button" className={missed.length || next ? "kf-line" : "kf-cta"} onClick={nextPack.open} data-testid="flashcard-next-pack">
                {fill(T.pack.next, { pack: nextPack.name })}
              </button>
            )}
            {!missed.length && !next && !nextPack && (
              <button type="button" className="kf-cta" onClick={stop} data-testid="flashcard-other">
                {T.other}
              </button>
            )}
          </div>
        </div>
        <div>
          <div className="kf-tiles mnb-scroll">{cards.map((k, i) => children(k, answers[i]))}</div>
          <p className="kf-note">
            {T.open} {note}
          </p>
        </div>
      </div>
    </div>
  );
}
