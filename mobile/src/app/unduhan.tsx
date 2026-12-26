import { useRef, useState } from "react";
import { View } from "react-native";
import { build } from "@/lesson/build";
import { LINE, LINES, lineAtom, useLine } from "@/lesson/lines";
import type { Lesson } from "@/lesson/model";
import { offline, reason } from "@/lib/api";
import { useAtom } from "@/lib/atom";
import { source, type Clip } from "@/lib/clips";
import { dropFiles, keptBytes } from "@/lib/files";
import { useSay } from "@/lib/i18n";
import { strokesOf } from "@/ui/hooks";
import { Page } from "@/ui/page";
import { Button, Notice, T, Tap } from "@/ui/parts";
import { C } from "@/ui/theme";

/** Sekali unduh lima pertemuan: cukup untuk beberapa hari dan tidak membebani server. */
const AHEAD = 5;
const clipsOf = (l: Lesson): Clip[] => [...l.forms.flatMap((f) => [f.clip, f.example?.clip]), ...l.scene.map((x) => x.clip), ...l.quiz.flatMap((q) => q.listen ?? [])].filter((x): x is Clip => !!x);

export default function Downloads() {
  const { lang, t } = useSay();
  const line = useAtom(lineAtom);
  const { stops, at, error } = useLine(line);
  const [size, setSize] = useState(keptBytes);
  const [run, setRun] = useState<{ done: number; of: number } | null>(null);
  const [say, setSay] = useState<{ ok: boolean; text: string } | null>(null);
  const live = useRef(true);
  const next = stops?.slice(at, at + AHEAD) ?? [];
  const get = async () => {
    setSay(null);
    let missed = 0;
    try {
      live.current = true;
      setRun({ done: 0, of: next.length });
      for (const [i, stop] of next.entries()) {
        const { lesson } = await build(line, stop.id, lang, 45);
        if (lesson) {
          await Promise.all(lesson.forms.map((f) => f.draw && strokesOf(f.draw).catch(() => undefined)));
          for (const c of clipsOf(lesson)) {
            if (!live.current) return;
            await source(c).catch((e: unknown) => {
              if (offline(e)) throw e;
              missed += 1;
            });
          }
        } else missed += 1;
        setRun({ done: i + 1, of: next.length });
      }
      setSay({ ok: !missed, text: missed ? t(`Selesai, tetapi ${missed} bagian belum bisa diunduh. Coba lagi nanti.`, `Done, but ${missed} parts couldn't be downloaded. Try again later.`, `完了しましたが、${missed}件はダウンロードできませんでした。`) : t("Selesai. Pelajaran ini sudah bisa dipakai tanpa internet.", "Done. These lessons now work offline.", "完了しました。オフラインで使えます。") });
    } catch (e) {
      setSay({ ok: false, text: reason(e, t) });
    } finally {
      setRun(null);
      setSize(keptBytes());
    }
  };
  const mb = (size / 1_048_576).toLocaleString(lang === "id" ? "id-ID" : "en-US", { maximumFractionDigits: 1 });
  return (
    <Page color={C.sky} title={t("Unduhan", "Downloads", "ダウンロード")} about={t("Belajar di kereta atau di mana pun tanpa internet.", "Study on the train or anywhere without internet.", "電車の中でも、通信なしで学べます。")}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {LINES.map((l) => (
          <Tap key={l} disabled={!!run} accessibilityLabel={LINE[l].name} accessibilityState={{ selected: l === line }} onPress={() => { lineAtom.set(l); setSay(null); }} style={{ width: 50, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center", backgroundColor: LINE[l].color, borderWidth: l === line ? 4 : 0, borderColor: C.indigo }}>
            <T jp size={22} maxFontSizeMultiplier={1}>{LINE[l].sign}</T>
          </Tap>
        ))}
      </View>
      <T jp size={21}>{LINE[line].name}</T>
      {error && !stops && <Notice>{reason(error, t)}</Notice>}
      {next.map((x) => (
        <View key={x.id} style={{ flexDirection: "row", gap: 12, alignItems: "baseline" }}><T jp size={18} style={{ minWidth: 96 }}>{x.title}</T><T size={15} style={{ flex: 1 }}>{x.sub}</T></View>
      ))}
      {say && <Notice tone={say.ok ? "ok" : "warn"}>{say.text}</Notice>}
      <Button testID="download" icon={run ? undefined : "save"} disabled={!!run || !next.length} label={run ? t(`Mengunduh ${run.done} dari ${run.of}`, `Downloading ${run.done} of ${run.of}`, `${run.of}のうち${run.done}`) : t(`Unduh ${next.length} pertemuan berikutnya`, `Download the next ${next.length} lessons`, `次の${next.length}回をダウンロード`)} onPress={() => void get()} />
      {run && <Button tone="line" label={t("Hentikan", "Stop", "止める")} onPress={() => { live.current = false; }} />}
      <T size={15}>{t(`Suara yang tersimpan di ponsel ini: ${mb} MB. Kartu kata selalu tersimpan.`, `Audio kept on this phone: ${mb} MB. Word cards are always kept.`, `保存した音声：${mb}MB。カードはいつも保存されています。`)}</T>
      {size > 0 && !run && <Button tone="line" label={t("Hapus suara tersimpan", "Delete saved audio", "保存した音声を消す")} onPress={() => { dropFiles(); setSize(0); }} />}
    </Page>
  );
}
