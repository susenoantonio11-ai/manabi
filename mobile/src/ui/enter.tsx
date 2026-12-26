import { router } from "expo-router";
import { useSay } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { Button } from "./parts";

/** Tanpa akun menuju pendaftaran, siswa menuju tempatnya. */
export function Enter({ label, to, testID = "detail-enter" }: { label: string; to: () => void; testID?: string }) {
  const { t } = useSay();
  const { state } = useSession();
  if (state === "in") return <Button testID={testID} icon="next" label={label} onPress={to} />;
  if (state === "out") return <Button testID={testID} icon="next" label={t("Daftar untuk mulai", "Sign up to start", "登録して始める")} onPress={() => router.push("/daftar")} />;
  return <Button testID={testID} icon="next" label={t("Lanjutkan pendaftaran", "Continue signing up", "登録を続ける")} onPress={() => router.replace("/")} />;
}
