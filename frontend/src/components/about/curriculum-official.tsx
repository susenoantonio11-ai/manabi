"use client";

/** Kelola buku kurikulum, hanya akun official (docs/139). Paketnya dibuat dari sumber buku dengan alat/paket.py. */
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { fill } from "@/components/course/jlpt-text";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import { activateEdition, editions, publishBook, setAccess, type BookAccess, type Edition } from "./curriculum-api";
import type { CurriculumText } from "./curriculum-text";

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function CurriculumOfficial({ T, access, onChange }: { T: CurriculumText; access: BookAccess; onChange: () => void }) {
  const { locale } = useI18n();
  const [list, setList] = useState<Edition[] | null>(null);
  const [pct, setPct] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = () => editions().then(setList, (e) => setError(message(e)));
  useEffect(() => {
    void load();
  }, []);

  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      const done = await work();
      if (typeof done === "string") toast.success(done);
      onChange();
      await load();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
      setPct(null);
    }
  }
  const upload = (file: File) =>
    run(async () => {
      setPct(0);
      const book = await publishBook(file, setPct);
      return fill(T.uploaded, { s: book.sections, a: book.audio });
    });

  return (
    <section className="cu-official" aria-labelledby="cu-official" data-testid="cu-official">
      <p>{T.official}</p>
      <h2 id="cu-official" className="jh-serif">
        {T.officialTitle}
      </h2>
      <p>{T.officialLead}</p>
      <div className="cu-official-grid">
        <div>
          <label className="jh-btn is-black" aria-disabled={busy}>
            {T.upload}
            <input
              type="file"
              accept=".zip,application/zip"
              disabled={busy}
              data-testid="cu-upload"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void upload(file);
              }}
            />
          </label>
          {pct !== null && (
            <p role="status">
              {pct < 100 ? fill(T.uploading, { n: pct }) : T.processing}
              <progress max={100} value={pct} />
            </p>
          )}
          {error && (
            <p role="alert" className="cu-error">
              {error}
            </p>
          )}
          <fieldset disabled={busy}>
            <legend>{T.accessTitle}</legend>
            {(["students", "public"] as const).map((a) => (
              <label key={a}>
                <input type="radio" name="cu-access" checked={access === a} onChange={() => void run(() => setAccess(a))} data-testid={`cu-access-${a}`} />
                {T.access[a]}
              </label>
            ))}
          </fieldset>
        </div>
        <div>
          <h3>{T.editions}</h3>
          {list?.length === 0 && <p>{T.noEdition}</p>}
          <ul className="mnb-scroll" data-testid="cu-editions">
            {list?.map((b) => (
              <li key={b.id}>
                <b>
                  {b.title}, {b.edition}
                </b>
                <span>
                  {new Date(b.created_at).toLocaleString(INTL_LOCALE[locale], { dateStyle: "medium", timeStyle: "short" })}. {fill(T.editionInfo, { s: b.sections, a: b.audio, m: Math.round(b.size_bytes / 1048576) })}
                </span>
                {b.active ? (
                  <strong>{T.live}</strong>
                ) : (
                  <button type="button" disabled={busy} onClick={() => void run(() => activateEdition(b.id))}>
                    {T.use}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
