"use client";

/** Meja Arti dari AI (docs/183): arti kanji, kata, dan contoh kalimat yang ditulis AI, di samping arti Inggrisnya. Yang disetujui atau dibetulkan kehilangan tanda "perlu dicek" untuk semua siswa. */
import { useCallback, useEffect, useRef, useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { api } from "@/lib/api";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import { allOpen, MEANING_KINDS, MEANING_LANGS, MEANING_PAGE, MEANING_URL, meaningCheckSchema, meaningOverviewSchema, meaningPageSchema, type MeaningItem, type MeaningKind, type MeaningOverview, type MeaningPage } from "@/lib/meaning-checks";
import type { DeskText } from "./desk-text";
import { Field, Head, Notice, Pick, Sure, message, type NoticeData } from "./parts";

const SHOWS = ["open", "done"] as const;
type Show = (typeof SHOWS)[number];
const LEVELS = [5, 4, 3, 2, 1, 0];
const keyOf = (x: MeaningItem) => `${x.kind} ${x.ja} ${x.reading}`;

/** Ringkasannya di Semua materi. */
export function MeaningSection({ T, onOpen }: { T: DeskText; onOpen: () => void }) {
  const M = T.aiMeaning;
  const { locale } = useI18n();
  const [data, setData] = useState<MeaningOverview | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    api(MEANING_URL, meaningOverviewSchema).then(
      (d) => alive && setData(d),
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, []);
  const n = data ? allOpen(data) : 0;
  return (
    <section className="t-sc" data-testid="meaning-section">
      <Head title={M.title} note={!data ? (failed ? T.failed : T.loading) : n ? fill(M.note, { n: n.toLocaleString(INTL_LOCALE[locale]), b: Object.values(data.langs).filter(Boolean).length }) : M.full}>
        {data && (
          <button type="button" className={`t-kc${n ? " is-hi" : ""}`} onClick={onOpen} data-testid="meaning-open">
            {n ? M.open : T.open}
          </button>
        )}
      </Head>
    </section>
  );
}

export function MeaningDesk({ T, onBack }: { T: DeskText; onBack: () => void }) {
  const M = T.aiMeaning;
  const { locale } = useI18n();
  const num = (n: number) => n.toLocaleString(INTL_LOCALE[locale]);
  const [lang, setLang] = useState("id");
  const [data, setData] = useState<MeaningOverview | null>(null);
  const [page, setPage] = useState<MeaningPage | null>(null);
  const [picked, setPicked] = useState<MeaningKind | null>(null);
  const [level, setLevel] = useState<number | null>(null);
  const [show, setShow] = useState<Show>("open");
  const [typed, setTyped] = useState("");
  const [q, setQ] = useState("");
  const [offset, setOffset] = useState(0);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<NoticeData | null>(null);
  /** Hanya jawaban terakhir yang dipakai bila pilihannya berganti selama memuat. */
  const turn = useRef(0);
  const list = useRef<HTMLUListElement>(null);

  const cells = data?.cells ?? [];
  const sum = (key: Show, k?: MeaningKind, l?: number | null) => cells.filter((c) => (!k || c.kind === k) && (l == null || c.level === l)).reduce((n, c) => n + c[key], 0);
  // Sebelum memilih, yang terbuka adalah jenis pertama yang masih punya arti belum diperiksa
  const kind = picked ?? MEANING_KINDS.find((k) => sum("open", k)) ?? "kanji";

  const load = useCallback(async () => {
    const mine = ++turn.current;
    const d = await api(`${MEANING_URL}?lang=${lang}`, meaningOverviewSchema);
    if (mine === turn.current) setData(d);
  }, [lang]);
  const pages = useRef(0);
  const ready = !!data;
  const fetchPage = useCallback(async () => {
    const mine = ++pages.current;
    const query = new URLSearchParams({ lang, kind, show, q, offset: String(offset), limit: String(MEANING_PAGE), ...(level !== null && { level: String(level) }) });
    const d = await api(`${MEANING_URL}/items?${query}`, meaningPageSchema);
    return mine === pages.current ? d : null;
  }, [lang, kind, show, q, offset, level]);
  const take = useCallback(
    (d: MeaningPage | null) => {
      if (!d) return;
      // Halaman terakhir yang baru selesai diperiksa: mundur ke halaman yang masih berisi
      if (!d.items.length && offset) setOffset(Math.max(0, Math.ceil(d.total / MEANING_PAGE) - 1) * MEANING_PAGE);
      else setPage(d);
    },
    [offset],
  );
  useEffect(() => {
    load().catch((err) => setError(message(err, T.failed)));
  }, [load, T]);
  useEffect(() => {
    if (ready) fetchPage().then(take, (err) => setError(message(err, T.failed)));
  }, [ready, fetchPage, take, T]);
  useEffect(() => {
    const t = window.setTimeout(() => {
      setQ(typed.trim());
      setOffset(0);
    }, 300);
    return () => window.clearTimeout(t);
  }, [typed]);

  const move = (run: () => void) => {
    run();
    setOffset(0);
    setNote(null);
    setError(null);
  };
  const items = page?.items ?? [];
  const textOf = (x: MeaningItem) => edits[keyOf(x)] ?? x.text;
  const isEdited = (x: MeaningItem) => textOf(x).trim() !== x.text.trim();

  async function check(rows: MeaningItem[]) {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const body = { lang, items: rows.map((x) => ({ kind: x.kind, ja: x.ja, reading: x.reading, was: x.text, text: isEdited(x) ? textOf(x) : x.text })) };
      const out = await api(`${MEANING_URL}/check`, meaningCheckSchema, { method: "POST", body });
      setEdits((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !rows.some((x) => keyOf(x) === k))));
      setNote({ tone: out.changed ? "warn" : "ok", text: fill(M.saved, { n: num(out.checked) }), list: out.changed ? [fill(M.changed, { n: num(out.changed) })] : [] });
      await Promise.all([load(), fetchPage().then(take)]);
      if (rows.length > 1) list.current?.scrollTo({ top: 0 });
    } catch (err) {
      setError(message(err, T.notSaved));
    } finally {
      setBusy(false);
    }
  }

  const back = (
    <button type="button" className="t-ln" onClick={onBack} data-testid="meaning-back">
      {T.reasons.back}
    </button>
  );
  if (!data)
    return (
      <>
        {back}
        {error ? <Notice tone="warn" text={error} /> : <p className="t-em">{T.loading}</p>}
      </>
    );

  const name = MEANING_LANGS.find((l) => l.code === lang)!.label;
  const left = sum("open");
  const full = items.filter((x) => textOf(x).trim());
  const go = (at: string) =>
    show === "open" && (
      <Sure key={`${kind} ${offset} ${full.length}`} T={T} className="t-go" label={fill(M.all, { n: num(full.length) })} ask={fill(M.allAsk, { n: num(full.length) })} disabled={busy || !full.length} onYes={() => void check(full)} testId={`${at}-all`} />
    );

  return (
    <div className="t-gd" data-testid="meaning-desk">
      <div className="t-main">
        {back}
        <section className="t-sc">
          <Head title={M.title} note={M.sub} />
          <Field label={M.lang} beside>
            <select value={lang} disabled={busy} onChange={(e) => move(() => { setLang(e.target.value); setPicked(null); setLevel(null); setPage(null); })} data-testid="meaning-lang">
              {MEANING_LANGS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} ({num(data.langs[l.code] ?? 0)})
                </option>
              ))}
            </select>
          </Field>
          <div className="t-mean-pick">
            <Pick label={M.kind} options={MEANING_KINDS} value={kind} text={(k) => `${M.kinds[k]} ${num(sum(show, k))}`} onPick={(k) => move(() => { setPicked(k); setLevel(null); })} testId="meaning-kind" />
            <Pick label={T.show} options={SHOWS} value={show} text={(s) => M.shows[s]} onPick={(s) => move(() => setShow(s))} testId="meaning-show" />
          </div>
          <div className="t-mean-pick">
            <div className="t-sf" role="group" aria-label={M.level}>
              <button type="button" aria-pressed={level === null} onClick={() => move(() => setLevel(null))} data-testid="meaning-level-all">
                {M.levels} <b>{num(sum(show, kind))}</b>
              </button>
              {LEVELS.filter((l) => sum(show, kind, l)).map((l) => (
                <button key={l} type="button" aria-pressed={level === l} onClick={() => move(() => setLevel(l))} data-testid={`meaning-level-${l}`}>
                  {l ? `N${l}` : M.noLevel} <b>{num(sum(show, kind, l))}</b>
                </button>
              ))}
            </div>
            <input type="search" className="t-find" aria-label={M.find} placeholder={M.find} value={typed} onChange={(e) => setTyped(e.target.value)} data-testid="meaning-find" />
          </div>
          {note && <Notice {...note} testId="meaning-note" />}
          {error && <Notice tone="warn" text={error} testId="meaning-error" />}
          {!page ? (
            <p className="t-em">{T.loading}</p>
          ) : !items.length ? (
            <p className="t-em" data-testid="meaning-none">
              {q ? T.noItems : show === "open" ? M.none : M.noneDone}
            </p>
          ) : (
            <ul ref={list} className="t-mean mnb-scroll" data-testid="meaning-list" tabIndex={0} aria-label={M.title}>
              {items.map((x) => {
                const k = keyOf(x);
                const edited = isEdited(x);
                return (
                  <li key={k} data-testid="meaning-row">
                    <div>
                      <b lang="ja">{x.ja}</b>
                      {x.reading && x.reading !== x.ja && <span lang="ja">{x.reading}</span>}
                      <p lang="en">{x.english ?? M.noEnglish}</p>
                    </div>
                    <textarea rows={1} maxLength={1000} lang={lang} aria-label={fill(M.field, { x: x.ja })} value={textOf(x)} disabled={busy} onChange={(e) => setEdits((all) => ({ ...all, [k]: e.target.value }))} data-testid="meaning-text" />
                    <button type="button" className={edited ? "t-kc is-ok" : "t-kc"} disabled={busy || !textOf(x).trim() || (show === "done" && !edited)} aria-label={`${edited ? M.fix : show === "done" ? M.done : M.right}, ${x.ja}`} onClick={() => void check([x])} data-testid="meaning-ok">
                      {edited ? M.fix : show === "done" ? M.done : M.right}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {!!page && page.total > MEANING_PAGE && (
            <div className="t-row" data-testid="meaning-pages">
              <button type="button" className="t-kc" disabled={busy || !offset} onClick={() => setOffset(Math.max(0, offset - MEANING_PAGE))} data-testid="meaning-prev">
                {M.prev}
              </button>
              <span>{fill(M.range, { a: num(offset + 1), b: num(offset + items.length), n: num(page.total) })}</span>
              <button type="button" className="t-kc" disabled={busy || offset + MEANING_PAGE >= page.total} onClick={() => setOffset(offset + MEANING_PAGE)} data-testid="meaning-next">
                {M.next}
              </button>
            </div>
          )}
        </section>
      </div>
      <aside className="t-side">
        <div className="t-tk" data-testid="meaning-ticket">
          <div className="p1">
            <p className="k" lang="ja">
              意味票
            </p>
            <h2 className="jh-serif">{name}</h2>
            <p className="t-big">
              <b data-testid="meaning-left">{num(left)}</b>
            </p>
            <p>{M.left}</p>
          </div>
          <div className="p2">
            <ol className="t-flow">
              {M.flow.map((x, i) => (
                <li key={x}>
                  <i>{i + 1}</i>
                  {x}
                </li>
              ))}
            </ol>
            {go("meaning")}
          </div>
        </div>
      </aside>
      <div className="t-br">
        <p>
          <b>{name}</b>
          {num(left)} {M.left}
        </p>
        {go("meaning-bar")}
      </div>
    </div>
  );
}
