"use client";

import Link from "next/link";
import { BookOpenCheck, ChevronDown, FileText, Headphones, Loader2, Package, Play, Send, Square, Trash2, TriangleAlert } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { CardTitle } from "@/components/exam/exam-dashboard";
import { JFT_SECTIONS } from "@/components/exam/jft-setup";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { bookSchema, uploadInChunks, type BookPart, type ExamBook } from "@/lib/exam-books";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { BookQuestions } from "./book-questions";

type Props = { book: ExamBook; chunkMb: number; direct: boolean; aiAvailable: boolean; onChange: () => Promise<unknown> };

export function BookCard({ book: b, chunkMb, direct, aiAvailable, onChange }: Props) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [preview, setPreview] = useState(false);
  const id = `bks-${b.id}`;
  const usable = Object.values(b.by_section).reduce((a, n) => a + n, 0);

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await work();
      await onChange();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("examBooks.retryLater"));
    } finally {
      setBusy(false);
    }
  };
  const post = (path: string, body: unknown) => run(() => api(`/exam-books/${b.id}/${path}`, bookSchema, { method: "POST", body }));

  return (
    <section className="mcl-card exr-card bks-book" aria-labelledby={id} data-testid="book-card">
      <CardTitle
        id={id}
        icon={b.kind === "pack" ? Package : FileText}
        sub={[b.original_filename, b.page_count && t("examBooks.pages", { n: b.page_count }), `${(b.size_bytes / 1048576).toFixed(1)} MB`].filter(Boolean).join(" · ")}
      >
        {b.title}
      </CardTitle>
      {b.status === "preparing" && (
        <p className="bks-state" role="status">
          <Loader2 className="animate-spin" aria-hidden /> {t("examBooks.preparing")}
        </p>
      )}
      {b.status === "failed" && (
        <p className="exr-warn" role="alert">
          <TriangleAlert aria-hidden /> {t("examBooks.failed")}. {b.error_message}
        </p>
      )}
      {b.status === "ready" && (
        <>
          <p className="bks-state" data-testid="book-state">
            <span className={b.published_at ? "bks-dot is-on" : "bks-dot"} aria-hidden /> {t(b.published_at ? "examBooks.live" : "examBooks.draft")}
          </p>
          {b.kind === "pdf" && <Reading book={b} busy={busy} aiAvailable={aiAvailable} onRead={(body) => post("read", body)} />}
          {b.kind === "pdf" && <Audio book={b} busy={busy} chunkMb={chunkMb} direct={direct} run={run} />}

          <h3 className="bks-sub">{t("examBooks.usable")}</h3>
          <dl className="exr-facts bks-sections" data-testid="book-sections">
            {JFT_SECTIONS.map((x) => (
              <div key={x}>
                <dt>{t(`examBooks.section.${x}`)}</dt>
                <dd>{b.by_section[x] ?? 0}</dd>
              </div>
            ))}
          </dl>
          {b.needs_key > 0 && (
            <p className="exr-warn">
              <TriangleAlert aria-hidden /> {t("examBooks.needsKey", { n: b.needs_key })}
            </p>
          )}
          {b.needs_audio > 0 && (
            <p className="exr-warn">
              <TriangleAlert aria-hidden /> {t("examBooks.needsAudio", { n: b.needs_audio })}
            </p>
          )}
          {preview && <BookQuestions bookId={b.id} />}
          {b.kind === "pack" && !b.published_at && <p className="mcl-note">{t("examBooks.publishPack")}</p>}
        </>
      )}
      <div className="bks-actions">
        {b.status === "ready" && (
          <>
            <button type="button" className="mcl-outline-btn" aria-expanded={preview} onClick={() => setPreview(!preview)} data-testid="book-preview">
              <ChevronDown aria-hidden /> {t("examBooks.preview")}
            </button>
            <button type="button" className={b.published_at ? "mcl-outline-btn" : "exr-btn bks-wide"} disabled={busy || (!b.published_at && !usable)} onClick={() => post("publish", { published: !b.published_at })} data-testid="book-publish">
              <Send aria-hidden /> {t(b.published_at ? "examBooks.unpublish" : "examBooks.publish")}
            </button>
          </>
        )}
        <button type="button" className="mcl-outline-btn" disabled={busy || b.status === "preparing"} onClick={() => setAsking(true)} data-testid="book-delete">
          <Trash2 aria-hidden /> {t("examBooks.delete")}
        </button>
      </div>
      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("examBooks.deleteAsk")}</DialogTitle>
            <DialogDescription>{b.title}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAsking(false)}>
              {t("examBooks.cancel")}
            </Button>
            <Button
              disabled={busy}
              onClick={() => {
                setAsking(false);
                void run(() => api(`/exam-books/${b.id}`, null, { method: "DELETE" }));
              }}
            >
              {t("examBooks.deleteYes")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/** Pembacaan PDF per bagian 40 halaman, satu per satu. Admin mulai dari satu bagian untuk memeriksa hasilnya. */
function Reading({ book: b, busy, aiAvailable, onRead }: { book: ExamBook; busy: boolean; aiAvailable: boolean; onRead: (body: { until: number; use_ai: boolean; ai_consent: boolean }) => void }) {
  const { t } = useI18n();
  const [ai, setAi] = useState(b.use_ai && aiAvailable);
  const [consent, setConsent] = useState(false);
  const last = b.parts.at(-1)?.part_no ?? 0;
  const next = b.parts.find((p) => p.status === "waiting")?.part_no;
  const reading = b.parts.some((p) => p.status === "reading");
  const more = reading && b.parts.some((p) => p.status === "waiting" && p.part_no <= b.read_until);
  const read = (until: number) => onRead({ until, use_ai: ai, ai_consent: ai && consent });
  return (
    <div className="bks-reading">
      <ol className="bks-parts" data-testid="book-parts">
        {b.parts.map((p) => (
          <Part key={p.document_id} part={p} />
        ))}
      </ol>
      {next !== undefined && !reading && (
        <>
          {aiAvailable && (
            <label className="bks-check">
              <input type="checkbox" checked={ai} onChange={(e) => setAi(e.target.checked)} data-testid="read-ai" />
              <span>{t("examBooks.useAi")}</span>
            </label>
          )}
          {ai && (
            <label className="bks-check">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} data-testid="read-consent" />
              <span>{t("examBooks.consent")}</span>
            </label>
          )}
          <div className="bks-actions">
            <button type="button" className="exr-btn bks-wide" disabled={busy || (ai && !consent)} onClick={() => read(next)} data-testid="read-one">
              <Play aria-hidden /> {t("examBooks.readOne")}
            </button>
            <button type="button" className="mcl-outline-btn" disabled={busy || (ai && !consent)} onClick={() => read(last)} data-testid="read-all">
              <BookOpenCheck aria-hidden /> {t("examBooks.readAll")}
            </button>
          </div>
        </>
      )}
      {more && (
        <button type="button" className="mcl-outline-btn" disabled={busy} onClick={() => read(0)} data-testid="read-stop">
          <Square aria-hidden /> {t("examBooks.stop")}
        </button>
      )}
    </div>
  );
}

function Part({ part: p }: { part: BookPart }) {
  const { t } = useI18n();
  return (
    <li data-status={p.status}>
      <b>{t("examBooks.part", { n: p.part_no })}</b>
      <span>{t("examBooks.pageRange", { a: p.page_from, b: p.page_to })}</span>
      <span>
        {t(`examBooks.st_${p.status}` as I18nKey)}
        {p.status === "reading" && ` ${p.progress_pct}%`}
      </span>
      {p.candidates > 0 && <span>{t("examBooks.found", { n: p.candidates, a: p.approved, p: p.pending })}</span>}
      {p.status === "failed" && p.error_message && <span>{p.error_message}</span>}
      {p.material_id && (p.status === "review" || p.status === "done" || p.status === "failed") && (
        <Link href={`/resources/content-studio/${p.material_id}`}>{t("examBooks.review")}</Link>
      )}
    </li>
  );
}

function Audio({ book: b, busy, chunkMb, direct, run }: { book: ExamBook; busy: boolean; chunkMb: number; direct: boolean; run: (work: () => Promise<unknown>) => Promise<void> }) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<string | null>(null);
  const add = (files: File[]) =>
    run(async () => {
      try {
        for (const [i, f] of files.entries()) {
          const keys = await uploadInChunks(f, chunkMb, direct, (n) => setState(`${i + 1}/${files.length} · ${n}%`));
          await api(`/exam-books/${b.id}/audio`, null, { method: "POST", body: { filename: f.name, keys } });
        }
      } finally {
        setState(null);
      }
    });
  return (
    <div className="bks-audio">
      <h3 className="bks-sub">{t("examBooks.audio")}</h3>
      <p className="mcl-note">
        {t("examBooks.audioNote")} {b.audio.length > 0 && t("examBooks.audioDone", { n: b.audio.length })}
      </p>
      <input
        ref={input}
        type="file"
        accept="audio/*"
        multiple
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length) void add(files);
        }}
        data-testid="audio-file"
      />
      <button type="button" className="mcl-outline-btn" disabled={busy} onClick={() => input.current?.click()}>
        {state ? <Loader2 className="animate-spin" aria-hidden /> : <Headphones aria-hidden />} {state ?? t("examBooks.addAudio")}
      </button>
    </div>
  );
}
