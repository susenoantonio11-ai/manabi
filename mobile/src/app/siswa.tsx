import { useState } from "react";
import { useSay } from "@/lib/i18n";
import { signIn, signOut, useSession } from "@/lib/session";
import { useSubmit } from "@/ui/form";
import { Page } from "@/ui/page";
import { Button, Field, Notice, T } from "@/ui/parts";
import { C } from "@/ui/theme";

/** Akun sudah masuk dan punya ID Siswa, tetapi kelas baru terbuka setelah kata sandi ID Siswanya diisi. Aturannya sama dengan web. */
export default function StudentSignIn() {
  const { t } = useSay();
  const { student } = useSession();
  const [id, setId] = useState(student?.student_id ?? "");
  const [password, setPassword] = useState("");
  const { busy, error, submit } = useSubmit();
  const ready = id.trim().length > 2 && password.length > 0;
  const go = () => ready && void submit(() => signIn(id, password));
  return (
    <Page back={false} color={C.teal} title={t("Satu langkah lagi", "One more step", "あと少しです")} about={t("Kelas dibuka dengan ID Siswa.", "Classes open with your Student ID.", "授業は学生IDで開きます。")}>
      <Field testID="who" label={t("ID Siswa", "Student ID", "学生ID")} value={id} onChangeText={setId} autoCapitalize="characters" autoCorrect={false} />
      <Field testID="password" label={t("Kata sandi ID Siswa", "Student ID password", "学生IDのパスワード")} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" onSubmitEditing={go} />
      <T size={15}>{t("Kata sandi ini kamu buat saat memilih program, bisa berbeda dengan kata sandi akunmu.", "You set this password when choosing a program. It can differ from your account password.", "プログラムを選んだときに決めたパスワードです。")}</T>
      {error && <Notice>{error}</Notice>}
      <Button testID="submit" busy={busy} disabled={!ready} label={t("Buka kelas", "Open classes", "授業を開く")} onPress={go} />
      <Button tone="line" label={t("Keluar", "Sign out", "ログアウト")} onPress={() => void submit(signOut)} />
    </Page>
  );
}
