"use client";

/** Sesi latihan, ujian kelas, kuis, dan simulasi JFT: data dan waktunya di sini, tampilannya di components/exam (docs/125). */
import { BackIfMissing } from "@/components/layout/page-back";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { FuriganaText, StemText, tokenArrayFrom } from "@/components/questions/japanese-text";
import { ClassExamResult } from "@/components/exam/class-exam-result";
import { ExamGuard } from "@/components/exam/exam-guard";
import { JftResult } from "@/components/exam/jft-result";
import { ClassExamRoom } from "@/components/exam/class-exam-room";
import { isJft, jftOrder } from "@/components/exam/result-parts";
import { HandInDialog, numberBlocks, tagged } from "@/components/exam/room-parts";
import { ROOM_TEXT } from "@/components/exam/room-text";
import { AudioPlayer } from "@/components/media/audio-player";
import { QuestionImage } from "@/components/media/question-image";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { sessionApi } from "@/lib/exam-preview";
import { readSpot, saveSpot } from "@/lib/exam-return";
import { tNow, useI18n } from "@/lib/i18n/auth-i18n";
import { formatClock, sessionSchema, type PracticeSession, type SessionItem } from "@/lib/practice-schemas";

export function SessionPlayer() {
  const { t: tx, locale } = useI18n();
  const T = ROOM_TEXT[locale];
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [s, setS] = useState<PracticeSession | null>(null);
  const [idx, setIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const shownAt = useRef(0);
  const autoSubmitted = useRef(false);

  const apply = useCallback((next: PracticeSession) => {
    setS(isJft(next) ? { ...next, items: jftOrder(next.items) } : next);
    setRemaining(next.remaining_seconds);
  }, []);

  useEffect(() => {
    sessionApi(`/practice/sessions/${id}`, sessionSchema)
      .then((r) => {
        // Mock per level (timer per bagian) punya halaman ujian sendiri
        if (r.timer) {
          router.replace(`/mock-exam/session/${r.id}`);
          return;
        }
        apply(r);
        // Lanjutkan dari soal pertama yang belum dijawab
        const list = isJft(r) ? jftOrder(r.items) : r.items;
        const spot = list.findIndex((x) => x.question_id === readSpot("q")); // pulang dari pelajaran ke soal yang tadi
        setIdx(r.status === "in_progress" ? Math.max(0, spot >= 0 ? spot : list.findIndex((x) => !x.answer?.selected_option_id)) : 0);
      })
      .catch((e) =>
        setError(e instanceof Error ? e.message : tNow("ses.gagal_memuat_sesi")),
      );
  }, [id, apply, router]);

  useEffect(() => {
    shownAt.current = nowMs();
  }, [idx]);

  const submit = useCallback(async () => {
    setBusy(true);
    try {
      apply(
        await sessionApi(`/practice/sessions/${id}/submit`, sessionSchema, {
          method: "POST",
        }),
      );
      setConfirm(false);
      saveSpot("q", null);
      setIdx(0);
      window.scrollTo({ top: 0 });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : tNow("ses.gagal_mengumpulkan"));
    } finally {
      setBusy(false);
    }
  }, [id, apply]);

  // Timer tampilan. Server tetap memegang batas waktu sebenarnya.
  const inProgress = s?.status === "in_progress";
  useEffect(() => {
    if (!inProgress || remaining === null) return;
    if (remaining <= 0) {
      if (!autoSubmitted.current) {
        autoSubmitted.current = true;
        toast.warning(tNow("ses.waktu_habis_jawaban_dikumpulkan"));
        void submit();
      }
      return;
    }
    const t = setTimeout(
      () => setRemaining((r) => (r === null ? r : r - 1)),
      1000,
    );
    return () => clearTimeout(t);
  }, [remaining, inProgress, submit]);

  const item = s?.items[idx];

  async function choose(it: SessionItem, optionId: string) {
    if (!s || s.status !== "in_progress" || busy) return;
    if (it.revealed) return;
    setBusy(true);
    try {
      const next = await sessionApi(
        `/practice/sessions/${id}/answers`,
        sessionSchema,
        {
          method: "POST",
          body: {
            question_id: it.question_id,
            option_id: optionId,
            time_spent_ms: nowMs() - shownAt.current,
          },
        },
      );
      apply(next);
      shownAt.current = nowMs();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : tx("ses.gagal_menyimpan_jawaban"));
      sessionApi(`/practice/sessions/${id}`, sessionSchema)
        .then(apply)
        .catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  async function openPart(key: string) {
    setBusy(true);
    try {
      apply(await sessionApi(`/practice/sessions/${id}/open-part`, sessionSchema, { method: "POST", body: { key } }));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : tx("ses.gagal"));
    } finally {
      setBusy(false);
    }
  }

  async function toggleMark(it: SessionItem) {
    try {
      apply(
        await sessionApi(`/practice/sessions/${id}/mark`, sessionSchema, {
          method: "POST",
          body: { question_id: it.question_id, marked: !it.marked },
        }),
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : tx("ses.gagal"));
    }
  }

  const answered = useMemo(
    () => s?.items.filter((x) => x.answer?.selected_option_id).length ?? 0,
    [s],
  );

  if (error)
    return (
      <div className="grid gap-4">
        <BackIfMissing fallback="/exam" />
        <Alert variant="destructive">
          <AlertTitle>{tx("ses.sesi_tidak_bisa_dibuka")}</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </div>
    );
  if (!s || !item) return <Skeleton className="h-96 w-full" />;

  if (!inProgress) return isJft(s) ? <JftResult s={s} onUpdate={apply} /> : <ClassExamResult s={s} />;
  return (
    <>
      <ExamGuard s={s} onClosed={() => void sessionApi(`/practice/sessions/${id}`, sessionSchema).then(apply)} />
      <ClassExamRoom s={s} index={idx} onIndex={setIdx} remaining={remaining} busy={busy} onChoose={(it, o) => void choose(it, o)} onMark={(it) => void toggleMark(it)} onAsk={() => setConfirm(true)} onSubmit={() => void submit()} onOpenPart={(key) => void openPart(key)} />
      <HandInDialog
        T={T}
        open={confirm}
        title={T.handIn}
        note={T.handNote}
        from={{ label: T.filled, value: `${answered}/${s.items.length}` }}
        to={remaining === null ? undefined : { label: T.left, value: formatClock(Math.max(0, remaining)) }}
        rows={tagged(numberBlocks(s.items, () => undefined))}
        busy={busy}
        confirm={T.submit}
        onOpen={(q) => setIdx(s.items.findIndex((x) => x.question_id === q))}
        onConfirm={() => void submit()}
        onClose={() => setConfirm(false)}
      />
    </>
  );
}

export function QuestionBody({ item }: { item: SessionItem }) {
  const { t: tx } = useI18n();
  const f = item.furigana;
  const stem = tokenArrayFrom(f?.tokens);
  const prompt = tokenArrayFrom(f?.prompt);
  const passage = tokenArrayFrom(f?.passage);
  // Untuk 聴解, teks di passage_ja biasanya skrip audio: disembunyikan sampai jawaban dibuka
  const showPassage = item.category !== "listening" || item.revealed;
  return (
    <>
      {item.audio_asset_id && (
        <AudioPlayer
          key={`${item.question_id}-${item.audio_asset_id}`}
          assetId={item.audio_asset_id}
          clip={item.audio_start_ms != null && item.audio_end_ms != null
            ? { start: item.audio_start_ms / 1000, end: item.audio_end_ms / 1000 } : null}
        />
      )}
      {item.image_asset_id && (
        <QuestionImage assetId={item.image_asset_id} alt={tx("ses.gambar_soal")} />
      )}
      {item.prompt_ja &&
        (prompt ? (
          <FuriganaText
            tokens={prompt}
            className="text-muted-foreground text-sm leading-loose"
          />
        ) : (
          <p lang="ja" className="text-muted-foreground text-sm">
            {item.prompt_ja}
          </p>
        ))}
      {item.passage_ja && showPassage && (
        <div
          lang="ja"
          className="fv-passage bg-muted/50 max-h-[50vh] overflow-y-auto rounded-md p-4 text-base leading-loose whitespace-pre-wrap"
        >
          {passage ? <FuriganaText tokens={passage} inline /> : item.passage_ja}
        </div>
      )}
      {stem ? (
        <FuriganaText
          tokens={stem}
          target={item.target_text}
          className="text-xl leading-[2.4]"
        />
      ) : (
        <StemText
          text={item.stem_ja}
          target={item.target_text}
          className="text-xl"
        />
      )}
    </>
  );
}

// Waktu dinding untuk menghitung lama menjawab. Dipanggil hanya dari event handler dan effect.
function nowMs(): number {
  return Date.now();
}
