import { router } from "expo-router";
import { useState } from "react";
import { useSay } from "@/lib/i18n";
import { signUp } from "@/lib/session";
import { strong, useSubmit } from "@/ui/form";
import { Page } from "@/ui/page";
import { Button, Field, Notice, T } from "@/ui/parts";
import { C } from "@/ui/theme";

export default function SignUp() {
  const { t } = useSay();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { busy, error, submit } = useSubmit();
  const ready = name.trim().length > 0 && /^\S+@\S+\.\S+$/.test(email.trim()) && strong(password, 10);
  const go = () => ready && void submit(() => signUp(name, email, password));
  return (
    <Page color={C.coral} title={t("Daftar akun baru", "Create an account", "新しく登録する")} about={t("Akunnya juga berlaku di web.", "The account works on the web too.", "ウェブでも同じアカウントが使えます。")}>
      <Field testID="name" label={t("Nama", "Name", "お名前")} value={name} onChangeText={setName} autoComplete="name" maxLength={80} />
      <Field testID="email" label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" />
      <Field testID="password" label={t("Kata sandi", "Password", "パスワード")} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="new-password" returnKeyType="go" onSubmitEditing={go} />
      <T size={15}>{t("Kata sandi minimal 10 karakter, berisi huruf dan angka.", "At least 10 characters, with letters and numbers.", "10文字以上で、文字と数字を入れてください。")}</T>
      {error && <Notice>{error}</Notice>}
      <Button testID="submit" busy={busy} disabled={!ready} label={t("Daftar", "Sign up", "登録する")} onPress={go} />
      <Button tone="line" label={t("Saya sudah punya akun", "I already have an account", "アカウントを持っています")} onPress={() => router.replace("/masuk")} />
    </Page>
  );
}
