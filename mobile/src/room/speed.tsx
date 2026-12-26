/** Baca cepat: bacaannya tertutup sampai Mulai ditekan, supaya waktunya jujur. */
import { useEffect, useRef, useState } from "react";
import { BackHandler, ScrollView, View } from "react-native";
import { useAtom } from "@/lib/atom";
import { useSay } from "@/lib/i18n";
import { letters, speedAtom } from "@/lib/texts";
import { Card } from "@/ui/kit";
import { Foot } from "@/ui/page";
import { Button, T } from "@/ui/parts";
import { C } from "@/ui/theme";

/** Lebih cepat dari ini berarti bacaannya tidak benar-benar dibaca. */
const TOO_FAST = 1500;
export function Speed({ title, lines, close }: { title: string; lines: string[]; close: () => void }) {
  const { t } = useSay();
  const best = useAtom(speedAtom);
  const [before] = useState(best);
  const [run, setRun] = useState<"idle" | "on" | "short" | number>("idle");
  const start = useRef(0);
  const n = letters(lines.join(""));
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      close();
      return true;
    });
    return () => sub.remove();
  }, [close]);
  const begin = () => {
    start.current = Date.now();
    setRun("on");
  };
  const end = () => {
    const v = Math.round(n / ((Date.now() - start.current) / 60_000));
    if (v > TOO_FAST) return setRun("short");
    setRun(v);
    speedAtom.set((s) => ({ last: v, best: Math.max(v, s?.best ?? 0) }));
  };
  const Fact = ({ a, b }: { a: string; b: number }) => <View style={{ flexDirection: "row" }}><T style={{ flex: 1 }}>{a}</T><T bold>{String(b)}</T></View>;
  return (
    <>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 90 }}>
        <T jp size={18}>{`${t("Baca cepat", "Speed reading", "速読")}, ${title}`}</T>
        <Card style={{ padding: 18, minHeight: 200 }}>
          {run === "idle" ? <T>{t(`Bacaannya ${n} huruf. Tekan Mulai, baca sampai habis, lalu tekan Selesai membaca.`, `The text has ${n} characters. Press Start, read to the end, then press Finished.`, `${n}字あります。「始める」を押して、最後まで読んだら「読み終わった」を押しましょう。`)}</T> : <T testID="speed-text" jp size={19} style={{ lineHeight: 34 }}>{lines.join("\n")}</T>}
        </Card>
        {typeof run === "number" && (
          <View style={{ borderRadius: 16, backgroundColor: C.indigo, padding: 18, alignItems: "center" }}>
            <T size={14} color={C.white}>{t("Kecepatanmu", "Your speed", "あなたの速さ")}</T>
            <T testID="speed-result" jp size={46} color={C.white}>{String(run)}</T>
            <T bold color={C.white}>{t("huruf per menit", "characters per minute", "字／分")}</T>
          </View>
        )}
        {run === "short" && <T testID="speed-short" bold>{t("Selesainya terlalu cepat untuk dihitung. Baca sampai kalimat terakhir.", "That was too quick to count. Read to the last sentence.", "速すぎて計算できません。最後の文まで読みましょう。")}</T>}
        {(before || typeof run === "number") && best && <Card style={{ padding: 16, gap: 8 }}>{before && <Fact a={t("Hasil sebelumnya", "Previous result", "前の結果")} b={before.last} />}<Fact a={t("Tertinggi", "Best", "最高")} b={best.best} /></Card>}
        <T size={14}>{t("Hasilnya tersimpan di ponsel ini.", "Results are kept on this phone.", "結果はこの端末に保存されます。")}</T>
      </ScrollView>
      <Foot>
        {run === "idle" ? <Button testID="speed-go" label={t("Mulai", "Start", "始める")} onPress={begin} /> : run === "on" ? <Button testID="speed-go" label={t("Selesai membaca", "Finished", "読み終わった")} onPress={end} /> : <View style={{ flexDirection: "row", gap: 10 }}><Button testID="speed-again" tone="line" style={{ flex: 1 }} label={t("Ulangi", "Again", "もう一度")} onPress={() => setRun("idle")} /><Button testID="speed-done" style={{ flex: 1 }} label={t("Selesai", "Done", "終わる")} onPress={close} /></View>}
      </Foot>
    </>
  );
}
