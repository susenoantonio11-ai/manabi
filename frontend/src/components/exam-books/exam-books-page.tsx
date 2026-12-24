"use client";

/** Buku soal simulasi (/resources/exam-books, docs/104): unggah, baca bagian demi bagian, audio, tinjau, lalu tayangkan. */
import { BookLock, Info, Loader2, LockKeyhole, TriangleAlert, Upload } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { CardTitle } from "@/components/exam/exam-dashboard";
import { useUploadMode } from "@/components/media/media-picker";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { bookSchema, booksSchema, uploadInChunks, type ExamBooks } from "@/lib/exam-books";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { BookCard } from "./book-card";
import "@/components/exam/exam-room.css";
import "./exam-books.css";

export function ExamBooksPage() {
  const { t } = useI18n();
  const [data, setData] = useState<ExamBooks | null>(null);
  const [misses, setMisses] = useState(0);
  const upload = useUploadMode();
  const direct = upload?.mode === "direct";

  const load = useCallback(
    () =>
      api("/exam-books", booksSchema)
        .then((d) => {
          setData(d);
          setMisses(0);
        })
        .catch(() => setMisses((n) => n + 1)),
    [],
  );
  const busy = !!data?.items.some((b) => b.status === "preparing" || b.parts.some((p) => p.status === "reading"));
  useEffect(() => {
    void load();
    const id = setInterval(() => void load(), busy ? 5000 : 30000);
    return () => clearInterval(id);
  }, [load, busy]);

  return (
    <div className="mcl-scope exr bks" data-testid="exam-books">
      {/* Satu pembacaan status yang gagal belum berarti server terputus (aturan 47) */}
      {(data ? misses >= 3 : misses > 0) && (
        <p className="exr-warn" role="alert">
          <TriangleAlert aria-hidden /> {t("examBooks.loadError")} {t("examBooks.retryLater")}
        </p>
      )}
      {!data && !misses && <Skeleton className="h-72 w-full" />}
      {data && !data.ready && (
        <p className="exr-notice" role="status" data-testid="not-ready">
          <LockKeyhole aria-hidden />
          <span>{t("examBooks.notReady")}</span>
        </p>
      )}
      {data?.ready && <UploadCard data={data} direct={direct} ready={!!upload && upload.mode !== "unavailable"} onDone={load} />}
      {data && !data.items.length && (
        <section className="mcl-card exr-card">
          <p className="mcl-note">{t("examBooks.empty")}</p>
        </section>
      )}
      {data?.items.map((b) => (
        <BookCard key={b.id} book={b} chunkMb={data.chunk_mb} direct={direct} aiAvailable={data.ai_available} onChange={load} />
      ))}
    </div>
  );
}

function UploadCard({ data, direct, ready, onDone }: { data: ExamBooks; direct: boolean; ready: boolean; onDone: () => Promise<unknown> }) {
  const { t } = useI18n();
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [rights, setRights] = useState(false);
  const [pct, setPct] = useState<number | null>(null);
  const sending = pct !== null;

  // Menutup tab di tengah unggahan membuang potongan yang sudah terkirim
  useEffect(() => {
    if (!sending) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [sending]);

  const send = async () => {
    if (!file) return;
    if (file.size > data.max_mb * 1024 * 1024) return void toast.error(t("examBooks.uploadNote", { pages: data.max_pages, mb: data.max_mb }));
    setPct(0);
    try {
      const keys = await uploadInChunks(file, data.chunk_mb, direct, setPct);
      await api("/exam-books", bookSchema, { method: "POST", body: { title: title.trim() || file.name.replace(/\.[^.]+$/, "").slice(0, 160), filename: file.name, keys, rights_confirmed: rights } });
      setFile(null);
      setTitle("");
      setRights(false);
      await onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("examBooks.retryLater"));
    } finally {
      setPct(null);
    }
  };

  return (
    <section className="mcl-card exr-card" aria-labelledby="bks-upload" data-testid="book-upload">
      <CardTitle id="bks-upload" icon={BookLock} sub={t("examBooks.uploadNote", { pages: data.max_pages, mb: data.max_mb })}>
        {t("examBooks.upload")}
      </CardTitle>
      <div className="bks-form">
        <label>
          <b>{t("examBooks.file")}</b>
          <Input key={file ? "ada" : "kosong"} type="file" accept=".pdf,.zip" disabled={sending} onChange={(e) => e.target.files?.[0] && setFile(e.target.files[0])} data-testid="book-file" />
          {file && (
            <small>
              {file.name} ({(file.size / 1048576).toFixed(1)} MB)
            </small>
          )}
        </label>
        <label>
          <b>{t("examBooks.name")}</b>
          <Input value={title} maxLength={160} disabled={sending} onChange={(e) => setTitle(e.target.value)} data-testid="book-title" />
        </label>
      </div>
      <label className="bks-check">
        <input type="checkbox" checked={rights} disabled={sending} onChange={(e) => setRights(e.target.checked)} data-testid="book-rights" />
        <span>{t("examBooks.rights")}</span>
      </label>
      <button type="button" className="exr-btn bks-wide" disabled={!file || !rights || sending || !ready} onClick={() => void send()} data-testid="book-send">
        {sending ? <Loader2 className="animate-spin" aria-hidden /> : <Upload aria-hidden />}
        {sending ? t("examBooks.sending", { n: pct }) : t("examBooks.send")}
      </button>
      <p className="mcl-note bks-info">
        <Info aria-hidden /> {t("examBooks.readNote")}
      </p>
    </section>
  );
}
