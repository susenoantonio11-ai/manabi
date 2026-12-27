import { useLocalSearchParams } from "expo-router";
import { usePresence, useScale } from "@/ui/hooks";
import { useSay } from "@/lib/i18n";
import { useLift } from "@/ui/lift";
import { Page } from "@/ui/page";
import { Write } from "@/ui/write";

export default function WriteScreen() {
  const { huruf } = useLocalSearchParams<{ huruf?: string }>();
  const { t } = useSay();
  usePresence("practice");
  // Di layar pendek tombolnya sampai ke tepi bawah, jadi ikon chat naik ke atasnya
  useLift(useScale().short ? 92 : 12);
  return (
    <Page title={t("Tulis dengan jari", "Write with your finger", "指で書く")} about={t("Ikuti urutan goresannya", "Follow the stroke order", "書き順をなぞりましょう")} still>
      <Write only={huruf} />
    </Page>
  );
}
