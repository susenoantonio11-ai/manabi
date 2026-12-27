"use client";

/**
 * Edit papan langsung dari Smart Classroom (docs/149), khusus akun official (peran diperiksa juga di server). Alatnya sama dengan
 * "Edit di papan" di Tambah Materi (BoardEditor): ada video = papan video itu, belum ada = papan langkah 形 pelajaran ini.
 * Begitu disimpan, papan di ruang belajar langsung dimuat ulang. Siswa yang sedang membuka kelas menerimanya beberapa detik kemudian.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { RotateCcw, X } from "lucide-react";
import { BoardEditor } from "@/components/class/board-editor";
import { formulaRows, noteLines, wordType, type VirtualBoard } from "@/components/class/class-lesson";
import { CLASSROOM_TEXT } from "@/components/class/classroom-text";
import { ExplainerVideoPlayer, type VideoControl } from "@/components/class/explainer-video-player";
import { lessonSource } from "@/components/class/smart-board";
import { PointsBoard } from "@/components/class/video-board";
import { fill } from "@/components/course/jlpt-text";
import { api } from "@/lib/api";
import { captionSchema, explainerVideoAdminSchema, plainCaptions, type ExplainerVideoAdmin, type VideoCaption } from "@/lib/explainer-videos";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import type { SenseiVoice } from "@/lib/sensei-voice";
import { lessonBoardSchema, type LessonBoard } from "@/lib/use-explainers";
import "@/components/class/video-desk.css";

const ignore = () => undefined;

/** Papan awal pelajaran sebagai poin yang bisa diubah satu per satu. Isinya sama dengan yang tampil di langkah 形. */
function lessonCaptions(board: VirtualBoard): VideoCaption[] {
  const formula = board.formation ? formulaRows(board.formation) : null;
  const lines: [VideoCaption["role"], string][] = [
    ...(!formula && board.reading ? ([["meaning", board.reading]] as [VideoCaption["role"], string][]) : []),
    ["meaning", board.meaning],
    ...noteLines(board.note ?? "").map((x): [VideoCaption["role"], string] => ["text", x]),
    ...(formula?.rows ?? []).map((row): [VideoCaption["role"], string] => {
      const { type, text } = wordType(row[0]);
      return ["form", [type && text ? `${type}（${text}）` : row[0], ...row.slice(1)].join(" ＋ ")];
    }),
    ...(formula?.notes ?? []).map((x): [VideoCaption["role"], string] => ["text", x]),
    ...board.examples.slice(0, 3).map((x): [VideoCaption["role"], string] => ["example", x.tr ? `${x.ja}（${x.tr}）` : x.ja]),
  ];
  return lines.filter(([, text]) => text.trim()).map(([role, text], n) => captionSchema.parse({ start: 0, end: 0.5, text: text.trim().slice(0, 600), note: true, role, n }));
}

export function RoomBoardEdit({
  videoId,
  board,
  lessonKey,
  saved,
  voiceRef,
  onSaved,
  onClose,
}: {
  /** Papan video yang diubah. null = papan pelajaran. */
  videoId: string | null;
  board: VirtualBoard | null;
  lessonKey: string | null;
  saved: LessonBoard | null;
  voiceRef: RefObject<SenseiVoice | null>;
  /** Muat ulang papan di ruang belajar. */
  onSaved: () => Promise<void>;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const T = CLASSROOM_TEXT[locale];
  const vx = (key: string, vars?: Record<string, string | number>) => t(`explainer.video.${key}` as I18nKey, vars);
  // Isi awal diambil sekali: pemuatan ulang di belakang layar tidak boleh menimpa yang sedang diubah
  const [first] = useState(() => (!videoId && board ? (saved?.captions ?? lessonCaptions(board)) : []));
  const [captions, setCaptions] = useState(first);
  const [start, setStart] = useState(first);
  const [video, setVideo] = useState<ExplainerVideoAdmin | null>(null);
  const [open, setOpen] = useState<number | "open">("open");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [warn, setWarn] = useState<"close" | "reset" | null>(null);
  const control = useRef<VideoControl | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const source = useMemo(() => (board ? lessonSource(board) : null), [board]);
  const dirty = JSON.stringify(plainCaptions(captions)) !== JSON.stringify(plainCaptions(start));

  const fail = useCallback((e: unknown) => setError(e instanceof Error && e.message ? e.message : T.editFailed), [T]);
  useEffect(() => {
    if (!videoId) return;
    let alive = true;
    api(`/admin/explainer-videos/${videoId}`, explainerVideoAdminSchema)
      .then((v) => {
        if (!alive) return;
        setVideo(v);
        setCaptions(v.captions);
        setStart(v.captions);
      })
      .catch((e: unknown) => alive && fail(e));
    return () => {
      alive = false;
    };
  }, [videoId, fail]);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    box.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      back?.focus?.();
    };
  }, []);

  const run = async (name: string, work: () => Promise<unknown>) => {
    setBusy(name);
    setError(null);
    try {
      await work();
      await onSaved().catch(() => undefined); // sudah tersimpan: pengecekan berkala memuatnya lagi
      onClose();
    } catch (e) {
      fail(e);
      setBusy(null);
    }
  };
  const save = () =>
    run("save", () =>
      video
        ? api(`/admin/explainer-videos/${video.id}`, explainerVideoAdminSchema, { method: "PATCH", body: { scenes: video.scenes, captions: plainCaptions(captions), publish: false } })
        : api("/admin/explainers/boards", lessonBoardSchema, { method: "PUT", body: { key: lessonKey, captions: plainCaptions(captions) } }),
    );
  const reset = () => {
    if (warn !== "reset") return setWarn("reset");
    void run("reset", () => api(`/admin/explainers/boards?key=${encodeURIComponent(lessonKey ?? "")}`, null, { method: "DELETE" }));
  };
  const close = () => {
    if (dirty && warn !== "close") return setWarn("close");
    onClose();
  };
  const heading = video?.source.heading ?? board?.heading ?? "";

  return (
    <div className="scr-editor tm" ref={box} role="dialog" aria-modal aria-label={fill(T.editTitle, { p: heading })} tabIndex={-1} data-testid="room-board-edit">
      <div className="t-video">
        <header>
          <div>
            <h2>{fill(T.editTitle, { p: heading })}</h2>
            <p>{videoId ? T.editVideo : T.editLesson}</p>
          </div>
          {!videoId && saved && (
            <button type="button" className="mam-btn" onClick={reset} disabled={!!busy} data-testid="room-board-reset">
              <RotateCcw className="size-4" aria-hidden /> {T.editReset}
            </button>
          )}
          <button type="button" className="mam-icon-btn" onClick={close} disabled={!!busy} aria-label={T.editClose} title={T.editClose} data-testid="room-board-close">
            <X className="size-5" aria-hidden />
          </button>
        </header>
        {(error || warn) && (
          <p className="mam-hint is-warn" role="alert" data-testid="room-board-message">
            {error ?? (warn === "reset" ? T.editResetSure : T.editDrop)}
          </p>
        )}
        {videoId && !video ? (
          !error && <p role="status">{T.loading}</p>
        ) : (
          <BoardEditor
            captions={captions}
            onCaptions={(c) => {
              setWarn(null);
              setCaptions(c);
            }}
            open={open}
            onOpen={(w) => (w === null ? close() : setOpen(w))}
            control={control}
            dirty={dirty}
            busy={busy}
            live={!video || video.status === "approved"}
            onSave={() => void save()}
            onUndo={() => {
              setCaptions(start);
              setOpen("open");
            }}
            vx={vx}
            timeless={!video}
          >
            {(edit, tools) =>
              video ? (
                <ExplainerVideoPlayer video={{ ...video, captions }} sound={{ voiceRef, onSpeaking: ignore }} controlRef={control} edit={edit} tools={tools} />
              ) : (
                source && (
                  <div className="exp">
                    <div className="exp-screen is-plain">
                      <PointsBoard source={source} points={captions.filter((c) => c.role)} lang={locale} time={null} edit={edit} />
                    </div>
                    {tools}
                    <p className="mam-hint">{T.editNote}</p>
                  </div>
                )
              )
            }
          </BoardEditor>
        )}
      </div>
    </div>
  );
}
