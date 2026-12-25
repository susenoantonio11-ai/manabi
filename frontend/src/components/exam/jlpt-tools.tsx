"use client";

/** Alat semua ruang ujian: Peserta (hanya simulasi), Catatan, Huruf, dan Laporkan soal (docs/76, docs/125). Tanpa kalkulator. */
import { Loader2, NotebookPen, UserRound, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { sessionApi } from "@/lib/exam-preview";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { participantsSchema, REPORT_REASONS, type PracticeSession } from "@/lib/practice-schemas";

const k = (s: string) => s as I18nKey;
const SIZES = ["s", "m", "l"] as const;
export type Reading = { size: (typeof SIZES)[number]; furigana: boolean };
const READING_KEY = "manabi.exam.reading";

const load = (key: string) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};
const store = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
};

/** Ukuran huruf dan furigana, disimpan di perangkat. */
export function useReading() {
  const [reading, setReading] = useState<Reading>({ size: "m", furigana: true });
  useEffect(() => {
    try {
      const r = JSON.parse(load(READING_KEY) ?? "{}") as Partial<Reading>;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- pilihan perangkat dipulihkan setelah hydration
      setReading({ size: SIZES.find((x) => x === r.size) ?? "m", furigana: r.furigana ?? true });
    } catch {
      // isi rusak: pakai pilihan awal
    }
  }, []);
  const update = (patch: Partial<Reading>) => {
    const next = { ...reading, ...patch };
    setReading(next);
    store(READING_KEY, JSON.stringify(next));
  };
  return [reading, update] as const;
}

/** Alat di hasil simulasi. Saat mengerjakan, alatnya di RoomTools (docs/125). */
export function SimulationTools({ s, reading, onReading }: { s: PracticeSession; reading: Reading; onReading: (patch: Partial<Reading>) => void }) {
  return (
    <div className="sim-tools">
      <NotesPanel s={s} className="sim-tool" />
      <FontMenu reading={reading} onReading={onReading} className="sim-tool" withFurigana />
    </div>
  );
}

export function FontMenu({ reading, onReading, className, withFurigana }: { reading: Reading; onReading: (patch: Partial<Reading>) => void; className: string; withFurigana?: boolean }) {
  const { t } = useI18n();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={className} data-testid="tool-font">
        {t("jlptSim.font")} <span lang="ja">Aあ</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{t("jlptSim.fontSize")}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={reading.size} onValueChange={(size) => onReading({ size: size as Reading["size"] })}>
          {SIZES.map((x) => (
            <DropdownMenuRadioItem key={x} value={x}>
              {t(k(`jlptSim.size_${x}`))}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        {withFurigana && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuCheckboxItem checked={reading.furigana} onCheckedChange={(furigana) => onReading({ furigana })}>
              {t("ses.furigana")}
            </DropdownMenuCheckboxItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function NotesPanel({ s, className }: { s: PracticeSession; className: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} data-testid="tool-notes">
        <NotebookPen aria-hidden /> {t("jlptSim.notes")}
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="overflow-y-auto">
          <Notes sessionId={s.id} />
        </SheetContent>
      </Sheet>
    </>
  );
}

export function ParticipantsPanel({ s, answered, className }: { s: PracticeSession; answered: number; className: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} data-testid="tool-participants">
        <Users aria-hidden /> {t("jlptSim.participants")}
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="overflow-y-auto">
          <Participants s={s} answered={answered} />
        </SheetContent>
      </Sheet>
    </>
  );
}

/** Setiap siswa punya sesi sendiri: yang tampil nama akun ini dan jumlah akun lain yang sedang mengerjakan level sama. */
function Participants({ s, answered }: { s: PracticeSession; answered: number }) {
  const { t } = useI18n();
  const [data, setData] = useState<{ display_name: string; others_active: number } | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    sessionApi(`/practice/sessions/${s.id}/participants`, participantsSchema)
      .then((r) => alive && setData(r))
      .catch(() => alive && setData(null));
    return () => {
      alive = false;
    };
  }, [s.id]);
  return (
    <>
      <SheetHeader>
        <SheetTitle>{t("jlptSim.participants")}</SheetTitle>
        <SheetDescription>{t("jlptSim.participantsNote")}</SheetDescription>
      </SheetHeader>
      <div className="space-y-3 px-4 pb-6 text-sm" data-testid="participants">
        {data === undefined && <Loader2 className="size-5 animate-spin" aria-label={t("practice.poolLoading")} />}
        {data === null && <p role="alert">{t("jlptSim.participantsError")}</p>}
        {data && (
          <>
            <div className="flex items-center gap-3 rounded-xl border p-3">
              <UserRound className="size-6 shrink-0" aria-hidden />
              <div className="min-w-0">
                <p className="truncate font-bold">
                  {data.display_name} ({t("jlptSim.you")})
                </p>
                <p>{t("jlptSim.answeredOf", { a: answered, b: s.total_questions })}</p>
              </div>
            </div>
            <p data-testid="participants-others">{data.others_active ? t("jlptSim.others", { n: data.others_active, level: s.level ?? "" }) : t("jlptSim.othersNone", { level: s.level ?? "" })}</p>
          </>
        )}
      </div>
    </>
  );
}

function Notes({ sessionId }: { sessionId: string }) {
  const { t } = useI18n();
  const key = `manabi.exam.notes.${sessionId}`;
  const [text, setText] = useState(() => load(key) ?? "");
  const [saved, setSaved] = useState(true);
  return (
    <>
      <SheetHeader>
        <SheetTitle>{t("jlptSim.notes")}</SheetTitle>
        <SheetDescription>{t(saved ? "jlptSim.notesNote" : "jlptSim.notesError")}</SheetDescription>
      </SheetHeader>
      <div className="px-4 pb-6">
        <Textarea
          rows={14}
          value={text}
          aria-label={t("jlptSim.notes")}
          onChange={(e) => {
            setText(e.target.value);
            setSaved(store(key, e.target.value));
          }}
        />
      </div>
    </>
  );
}

export function ReportDialog({ open, onOpenChange, sessionId, questionId }: { open: boolean; onOpenChange: (o: boolean) => void; sessionId: string; questionId: string }) {
  const { t } = useI18n();
  const [reason, setReason] = useState<(typeof REPORT_REASONS)[number]>("text");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  async function send() {
    setBusy(true);
    try {
      await sessionApi(`/practice/sessions/${sessionId}/report`, null, { method: "POST", body: { question_id: questionId, reason, note } });
      toast.success(t("jlptSim.reportSent"));
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("jlptSim.reportError"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("jlptSim.reportTitle")}</DialogTitle>
          <DialogDescription>{t("jlptSim.reportNote")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2 text-sm">
          {REPORT_REASONS.map((x) => (
            <label key={x} className="flex min-h-8 items-center gap-2">
              <input type="radio" name="report-reason" checked={reason === x} onChange={() => setReason(x)} className="size-4 accent-[#d71920]" /> {t(k(`jlptSim.reason_${x}`))}
            </label>
          ))}
          <Textarea value={note} maxLength={1000} rows={3} onChange={(e) => setNote(e.target.value)} placeholder={t("jlptSim.reportPh")} aria-label={t("jlptSim.reportPh")} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("ses.batal")}
          </Button>
          <Button onClick={() => void send()} disabled={busy} data-testid="report-send">
            {busy && <Loader2 className="animate-spin" />} {t("jlptSim.reportSend")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
