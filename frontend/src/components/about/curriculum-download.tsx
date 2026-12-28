"use client";

/** Panel unduh buku utuh (docs/139). Tampil hanya untuk akun yang boleh mengunduh, akun official juga mengunggah berkasnya di sini. */
import { useState } from "react";
import { BookOpen, Download, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { fill } from "@/components/course/jlpt-text";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import { AccessChoice } from "./curriculum-access";
import { downloadUrl, publishFile, setDownloadAccess, type CurriculumInfo, type FileKind } from "./curriculum-api";
import type { Book, GrammarBook } from "./curriculum-data";
import type { CurriculumText } from "./curriculum-text";

const TYPES = {
  pdf: { accept: ".pdf,application/pdf", Icon: BookOpen },
  voiced: { accept: ".html,text/html", Icon: Volume2 },
} as const;
type Row = { kind: FileKind; type: keyof typeof TYPES; volume?: number };
const INTRO_ROWS: Row[] = [{ kind: "pdf", type: "pdf" }, { kind: "voiced", type: "voiced" }];
const volumeRows = (b: GrammarBook): Row[] => b.volumes.flatMap((volume) => (b.kind === "exam" ? (["pdf"] as const) : (["pdf", "voiced"] as const)).map((type): Row => ({ kind: `${b.prefix}-${type}-${volume}` as FileKind, type, volume })));

export function CurriculumDownload({ T, book, info, official, onChange }: { T: CurriculumText; book: Book | GrammarBook; info: CurriculumInfo; official: boolean; onChange: () => void }) {
  const { locale } = useI18n();
  const [busy, setBusy] = useState<{ kind: FileKind; pct?: number } | null>(null);
  const [error, setError] = useState<{ kind: FileKind; text: string } | null>(null);
  const files = info.downloads ?? [];
  const grammar = "prefix" in book ? book : null;

  async function run(kind: FileKind, work: () => Promise<unknown>) {
    setBusy({ kind });
    setError(null);
    try {
      await work();
    } catch (e) {
      setError({ kind, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  }
  const get = (kind: FileKind) => run(kind, async () => window.location.assign(await downloadUrl(kind)));
  const put = (kind: FileKind, file: File) =>
    run(kind, async () => {
      await publishFile(kind, file, (pct) => setBusy({ kind, pct }));
      toast.success(T.stored);
      onChange();
    });

  return (
    <section id={grammar ? `unduh-${grammar.prefix}` : "unduh"} className="cu-get" aria-labelledby="cu-get" data-testid="cu-download">
      <div className="jh-head">
        <h2 id="cu-get" className="jh-serif jh-h2 is-small">
          {T.download}
        </h2>
        <p>{grammar ? fill(official ? T.downloadLeadVolumes : T.downloadStudentVolumes, { n: grammar.volumes.length }) : official ? T.downloadLead : T.downloadStudent}</p>
      </div>
      <ul>
        {(grammar ? volumeRows(grammar) : INTRO_ROWS).filter((k) => official || files.some((f) => f.kind === k.kind)).map(({ kind, type, volume }) => {
          const { accept, Icon } = TYPES[type];
          const file = files.find((f) => f.kind === kind);
          const mine = busy?.kind === kind ? busy : null;
          return (
            <li key={kind} data-testid={`cu-file-${kind}`}>
              <Icon aria-hidden />
              <div>
                <h3>{volume ? `${fill(T.volume, { n: volume })}, ${T.files[type][0]}` : T.files[type][0]}</h3>
                <p>{T.files[type][1]}</p>
                <p>
                  <b>{file ? fill(T.fileInfo, { m: Math.max(1, Math.round(file.size_bytes / 1048576)), d: new Date(file.updated_at).toLocaleDateString(INTL_LOCALE[locale], { dateStyle: "long" }) }) : T.noFile}</b>
                </p>
              </div>
              <div className="cu-get-do">
                {file && (
                  <button type="button" className="jh-btn is-black" disabled={!!busy} onClick={() => void get(kind)} data-testid={`cu-get-${kind}`}>
                    <Download aria-hidden />
                    {T.get}
                  </button>
                )}
                {official && (
                  <label className={`jh-btn${file ? "" : " is-black"}`} aria-disabled={!!busy}>
                    {file ? T.replace : T.put}
                    <input
                      type="file"
                      accept={accept}
                      disabled={!!busy}
                      data-testid={`cu-put-${kind}`}
                      onChange={(e) => {
                        const picked = e.target.files?.[0];
                        e.target.value = "";
                        if (picked) void put(kind, picked);
                      }}
                    />
                  </label>
                )}
              </div>
              {mine && (
                <p role="status">
                  {mine.pct === undefined ? T.getting : fill(T.uploading, { n: mine.pct })}
                  {mine.pct !== undefined && <progress max={100} value={mine.pct} />}
                </p>
              )}
              {error?.kind === kind && (
                <p role="alert" className="cu-error">
                  {error.text}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      {official && (
        <>
          <AccessChoice T={T} name="download" title={T.downloadWho} labels={T.downloadAccess} value={info.download_access} disabled={!!busy} save={setDownloadAccess} onSaved={onChange} />
          <p className="cu-get-note">{T.downloadNote}</p>
        </>
      )}
    </section>
  );
}
