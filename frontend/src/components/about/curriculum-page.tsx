"use client";

/**
 * Halaman Kurikulum di About MANABI (/about/kurikulum), docs/139. Satu alamat, dua tampilan: tanpa tanda # = penjelasan kurikulum untuk
 * semua orang, dengan #hari-12, #h3, #k5, dan seterusnya = bukunya. Alamat itu TERCETAK sebagai QR di buku, jadi alamat halaman dan
 * tanda #-nya tidak boleh diubah.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { fill } from "@/components/course/jlpt-text";
import { ClassBackButton } from "@/components/layout/page-back";
import { SourceLink } from "@/components/sources/source-link";
import { useArrive } from "@/lib/use-arrive";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { useCurriculumInfo, type CurriculumInfo } from "./curriculum-api";
import { CurriculumBook } from "./curriculum-book";
import { bookOfHash, BOOKS, CURRICULUM_PATH, DAYS, FACTS, INTRO, LETTERS, sectionOf, STAGES, WEEKS, type Book, type GrammarBook, type Section, type StageId, type Week } from "./curriculum-data";
import { CurriculumDownload } from "./curriculum-download";
import { CurriculumGrammar } from "./curriculum-grammar";
import { CurriculumOfficial } from "./curriculum-official";
import { CURRICULUM_TEXT, type CurriculumText } from "./curriculum-text";
import "@/components/course/course-hub.css";
import "./curriculum.css";

/** Tanda # di alamat. Next memindahkan halaman tanpa hashchange, jadi klik ikut diperiksa. */
function onHash(changed: () => void) {
  const later = () => [0, 150, 600].forEach((ms) => setTimeout(changed, ms));
  window.addEventListener("hashchange", changed);
  window.addEventListener("popstate", changed);
  document.addEventListener("click", later);
  return () => {
    window.removeEventListener("hashchange", changed);
    window.removeEventListener("popstate", changed);
    document.removeEventListener("click", later);
  };
}
const useHash = () => useSyncExternalStore(onHash, () => (window.location.pathname === CURRICULUM_PATH ? window.location.hash : ""), () => "");

const noStore = () => () => undefined;
/** Bagian terakhir yang dibaca di perangkat ini. */
export function useLastRead(book: Book) {
  const id = useSyncExternalStore(
    noStore,
    () => {
      try {
        return localStorage.getItem(book.last) ?? "";
      } catch {
        return "";
      }
    },
    () => "",
  );
  const last = sectionOf(id);
  return last && last.id !== book.first ? last : null;
}
export const sectionLabel = (s: Section, T: CurriculumText) => (s.kind === "day" ? `${fill(T.day, { n: s.n })}. ${s.title}` : s.kind === "letters" ? `${s.id.startsWith("h") ? "Hiragana" : "Katakana"} ${s.n}. ${s.title}` : s.kind === "lesson" ? `${s.n}. ${s.title}` : s.title);

export function CurriculumPage() {
  const { locale } = useI18n();
  const { user } = useAuth();
  const T = CURRICULUM_TEXT[locale];
  const hash = useHash();
  useArrive();
  const book = bookOfHash(hash);
  const { info, reload } = useCurriculumInfo(book.slug);
  const router = useRouter();
  const section = sectionOf(hash, info?.anchors);
  return (
    <div className="jh cu" data-testid="curriculum">
      <div className="mcl-crumbs cu-crumbs">
        <ClassBackButton fallback="/" onBack={section ? () => router.push(CURRICULUM_PATH + book.home) : undefined} />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href="/">{locale === "id" ? "Beranda" : locale === "ja" ? "ホーム" : "Home"}</Link>
          <span aria-hidden>›</span>
          <Link href="/#filosofi">{T.about}</Link>
          <span aria-hidden>›</span>
          {section ? <Link href={CURRICULUM_PATH + book.home}>{T.crumb}</Link> : <strong aria-current="page">{T.crumb}</strong>}
        </nav>
      </div>
      {section ? (
        <CurriculumBook T={T} book={book} section={section} target={decodeURIComponent(hash.slice(1))} info={info} onReload={reload} onRead={(id) => localStorage.setItem(book.last, id)} />
      ) : (
        <>
          <nav className="cu-books" aria-label={T.books} data-testid="cu-books">
            {BOOKS.map((b) => (
              <Link key={b.slug} href={CURRICULUM_PATH + b.home} aria-current={b === book ? "page" : undefined}>
                {b.name}
              </Link>
            ))}
          </nav>
          {book === INTRO ? <Explained T={T} info={info} official={user?.role === "admin"} onChange={reload} /> : <CurriculumGrammar key={book.slug} T={T} book={book as GrammarBook} info={info} official={user?.role === "admin"} onChange={reload} />}
          {user?.role === "admin" && <CurriculumOfficial T={T} access={info?.access ?? "students"} onChange={reload} />}
        </>
      )}
    </div>
  );
}

function Explained({ T, info, official, onChange }: { T: CurriculumText; info: CurriculumInfo | null | undefined; official: boolean; onChange: () => void }) {
  const downloads = !!info?.downloads && (official || info.downloads.length > 0);
  const last = useLastRead(INTRO);
  return (
    <>
      <section className="cu-hero" aria-labelledby="cu-title">
        <div>
          <h1 id="cu-title" className="jh-serif">
            {T.title}
          </h1>
          <p className="cu-ja" lang="ja">
            日本語カリキュラム
          </p>
          <p className="cu-lead">{T.lead}</p>
          <div className="jh-row">
            <a className="jh-btn is-red" href="#hari-1" data-testid="cu-start">
              {T.start}
            </a>
            {last && (
              <a className="jh-btn cu-resume" href={`#${last.id}`} data-testid="cu-resume">
                {fill(T.resume, { title: last.kind === "day" ? fill(T.day, { n: last.n }) : sectionLabel(last, T) })}
              </a>
            )}
            {downloads && (
              <a className="jh-btn" href="#unduh" data-testid="cu-to-download">
                {T.download}
              </a>
            )}
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- srcset sendiri, gambar statis dari /public */}
        <img className="cu-cover" src="/about/kurikulum-sampul-532.webp" srcSet="/about/kurikulum-sampul-532.webp 532w, /about/kurikulum-sampul.webp 1064w" sizes="(max-width: 820px) 60vw, 380px" width={532} height={756} alt={T.coverAlt} fetchPriority="high" />
        <dl className="cu-facts">
          {(["days", "letters", "kanji", "gates"] as const).map((k) => (
            <div key={k}>
              <dt>{T.facts[k]}</dt>
              <dd>{FACTS[k]}</dd>
            </div>
          ))}
        </dl>
      </section>

      {downloads && <CurriculumDownload T={T} book={INTRO} info={info} official={official} onChange={onChange} />}

      <section className="jh-sec" aria-labelledby="cu-map">
        <div className="jh-head">
          <h2 id="cu-map" className="jh-serif jh-h2">
            {T.mapTitle}
          </h2>
          <p>
            {T.mapLead} {T.bookLanguage}
          </p>
        </div>
        <div className="cu-stages">
          {STAGES.map((s) => (
            <Stage key={s} T={T} stage={s} />
          ))}
        </div>
      </section>

      <section className="jh-sec" aria-labelledby="cu-day">
        <div className="jh-head">
          <h2 id="cu-day" className="jh-serif jh-h2">
            {T.dayTitle}
          </h2>
          <p>{T.dayLead}</p>
        </div>
        <ol className="cu-sessions">
          {T.sessions.map(([name, what], i) => (
            <li key={name}>
              <b aria-hidden>{i + 1}</b>
              <h3>{name}</h3>
              <p>{what}</p>
            </li>
          ))}
        </ol>
        <div className="cu-under">
          <p>{T.letterDays}</p>
          <p className="cu-review">
            {T.review}
            <span>
              {[1, 3, 7, 14, 30].map((n) => (
                <b key={n}>{n}</b>
              ))}
            </span>
            {T.reviewDays}
          </p>
        </div>
      </section>

      <section className="jh-panel is-blue" aria-labelledby="cu-gates">
        <div className="jh-head">
          <h2 id="cu-gates" className="jh-serif jh-h2">
            {T.gatesTitle}
          </h2>
          <p>
            {T.gatesLead} {T.bridge}
          </p>
        </div>
        <ol className="cu-gates">
          {T.gates.map(([name, what, pass], i) => (
            <li key={name}>
              <a href={`#gerbang-${i + 1}`}>
                <small>{fill(T.day, { n: [15, 30, 45, 65][i] })}</small>
                <b>{name}</b>
              </a>
              <p>{what}</p>
              <p>
                <strong>{T.pass}:</strong> {pass}
              </p>
            </li>
          ))}
        </ol>
        <p className="cu-note">{T.gatesNote}</p>
      </section>

      <section className="jh-panel is-red cu-end" aria-labelledby="cu-book">
        <div>
          <h2 id="cu-book" className="jh-serif jh-h2">
            {T.bookTitle}
          </h2>
          <p>{T.bookBody}</p>
        </div>
        <div className="jh-promise">
          <b className="cu-who">{T.bookWho[info?.access ?? "students"]}</b>
          <a className="jh-btn is-black" href="#isi">
            {T.bookOpen}
          </a>
          <Link className="jh-btn" href="/course/introduce-to-japanese">
            {T.program}
          </Link>
          <small>
            {T.rights} <SourceLink />
          </small>
        </div>
      </section>
    </>
  );
}

function Stage({ T, stage }: { T: CurriculumText; stage: StageId }) {
  return (
    <section className={`cu-stage is-${stage}`} aria-labelledby={`cu-stage-${stage}`}>
      <header>
        <h3 id={`cu-stage-${stage}`} className="jh-serif">
          {T.stages[stage]}
        </h3>
        <p>{T.stageAims[stage]}</p>
      </header>
      <div>
        {WEEKS.filter((w) => w.stage === stage).map((w) => (
          <WeekRow key={w.n} T={T} week={w} />
        ))}
      </div>
    </section>
  );
}

function WeekRow({ T, week: w }: { T: CurriculumText; week: Week }) {
  return (
    <details className="cu-week" data-testid={`cu-week-${w.n}`}>
      <summary>
        <span className="cu-wn">{fill(T.week, { n: w.n })}</span>
        <span className="cu-wt">
          <b>{T.weeks[w.n - 1]}</b>
          <small>
            {fill(T.range, { a: w.from, b: w.to })}
            {w.kanji > 0 && `, ${fill(T.kanji, { n: w.kanji })}`}
          </small>
        </span>
        {w.gate && <span className="cu-gate">{fill(T.gate, { n: w.gate })}</span>}
        <ChevronDown aria-hidden />
      </summary>
      <ul>
        {DAYS.slice(w.from - 1, w.to).map((d) => (
          <li key={d.n}>
            <a href={`#hari-${d.n}`}>
              <span lang="ja" aria-hidden>
                {d.k}
              </span>
              <span>
                <small>{fill(T.day, { n: d.n })}</small> {d.t}
              </span>
              <ArrowRight aria-hidden />
            </a>
            {LETTERS.some((l) => l.d === d.n) && (
              <p>
                {LETTERS.filter((l) => l.d === d.n).map((l) => (
                  <a key={l.id} href={`#${l.id}`} lang="ja">
                    {l.t}
                  </a>
                ))}
              </p>
            )}
          </li>
        ))}
        {w.gate && (
          <li>
            <a href={`#gerbang-${w.gate}`}>
              <span aria-hidden>門</span>
              <b>{fill(T.gate, { n: w.gate })}</b>
              <ArrowRight aria-hidden />
            </a>
          </li>
        )}
      </ul>
    </details>
  );
}
