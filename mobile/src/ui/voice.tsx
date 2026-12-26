/** Pengaturan suara pembaca, sama di Artikel & Bacaan dan di tab Materi. */
import { useAtom } from "@/lib/atom";
import { useSay, type Say } from "@/lib/i18n";
import { RATES, voiceAtom, type Voice } from "@/lib/voice";
import { Card, Chips, Label } from "./kit";
import { Button, Sources, T } from "./parts";
import { Sheet, Toggle } from "./sheet";

export const rateName = (r: number) => `${r}x`;
export const voiceName = (t: Say, v: Voice) => `${v.who === "male" ? t("Laki-laki", "Male", "男性") : t("Perempuan", "Female", "女性")}, ${rateName(v.rate)}`;
/** reader = pilihan yang hanya berlaku di pembaca bacaan. */
export function VoiceSheet({ open, close, reader }: { open: boolean; close: () => void; reader?: boolean }) {
  const { t } = useSay();
  const v = useAtom(voiceAtom);
  const put = (x: Partial<Voice>) => voiceAtom.set((o) => ({ ...o, ...x }));
  return (
    <Sheet open={open} close={close} title={t("Pengaturan suara", "Voice settings", "音声の設定")}>
      <Label>{t("Suara pembaca", "Reader's voice", "読み上げの声")}</Label>
      <Chips testID="voice" list={[{ id: "female" as const, label: t("Perempuan", "Female", "女性") }, { id: "male" as const, label: t("Laki-laki", "Male", "男性") }]} value={v.who} set={(who) => put({ who })} />
      <Label>{t("Kecepatan", "Speed", "速さ")}</Label>
      <Chips testID="rate" list={RATES.map((r) => ({ id: r, label: rateName(r) }))} value={v.rate} set={(rate) => put({ rate })} />
      {reader && (
        <Card>
          <Toggle first testID="voice-follow" title={t("Ikuti kalimat", "Follow the sentence", "文を追う")} sub={t("Kalimat yang dibaca berwarna kuning", "The sentence being read turns yellow", "読んでいる文が黄色になります")} on={v.follow} set={(follow) => put({ follow })} />
          <Toggle testID="voice-loop" title={t("Ulangi satu kalimat", "Repeat one sentence", "一文をくり返す")} sub={t("Sampai kamu berhenti", "Until you stop it", "止めるまで続きます")} on={v.loop} set={(loop) => put({ loop })} />
          <Toggle testID="voice-dark" title={t("Tetap berbunyi saat layar mati", "Keep playing with the screen off", "画面を消しても続ける")} on={v.dark} set={(dark) => put({ dark })} />
        </Card>
      )}
      <T size={14}>{t("Suara dibuat mesin.", "Machine-made voice.", "音声は機械で作られています。")}</T>
      <Sources kind="voice" />
      <Button testID="voice-done" tone="indigo" label={t("Selesai", "Done", "閉じる")} onPress={close} />
    </Sheet>
  );
}
