import { router } from "expo-router";
import { useSay } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { Programs } from "@/ui/explore";
import { Page } from "@/ui/page";
import { Button } from "@/ui/parts";

/** Tombol Explore di layar pertama: semua program, juga sebelum punya akun. */
export default function Explore() {
  const { t } = useSay();
  const guest = useSession().state === "out";
  return (
    <Page title="Explore" about={t("Semua program di MANABI", "Every program in MANABI", "MANABIのすべてのプログラム")} foot={guest && <Button testID="explore-register" icon="next" label={t("Mulai belajar", "Start learning", "学習を始める")} onPress={() => router.push("/daftar")} />}>
      <Programs />
    </Page>
  );
}
