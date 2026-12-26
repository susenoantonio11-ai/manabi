import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { SITE } from "@/lib/api";
import { useSay } from "@/lib/i18n";
import { signIn } from "@/lib/session";
import { useSubmit } from "@/ui/form";
import { Page } from "@/ui/page";
import { Button, Field, Notice, T, Tap } from "@/ui/parts";
import { C } from "@/ui/theme";

export default function SignIn() {
  const { t } = useSay();
  const [who, setWho] = useState("");
  const [password, setPassword] = useState("");
  const { busy, error, submit } = useSubmit();
  const ready = who.trim().length > 2 && password.length > 0;
  const go = () => ready && void submit(() => signIn(who, password));
  return (
    <Page color={C.yellow} title={t("Masuk", "Sign in", "ログイン")} about={t("Pakai akun MANABI yang sama dengan di web.", "Use the same MANABI account as on the web.", "ウェブと同じアカウントでどうぞ。")}>
      <Field testID="who" label={t("Email atau ID Siswa", "Email or Student ID", "メールまたは学生ID")} value={who} onChangeText={setWho} autoCapitalize="none" autoCorrect={false} autoComplete="username" keyboardType="email-address" returnKeyType="next" />
      <Field testID="password" label={t("Kata sandi", "Password", "パスワード")} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" returnKeyType="go" onSubmitEditing={go} />
      {error && <Notice>{error}</Notice>}
      <Button testID="submit" busy={busy} disabled={!ready} label={t("Masuk", "Sign in", "ログイン")} onPress={go} />
      <Tap accessibilityRole="link" onPress={() => void WebBrowser.openBrowserAsync(`${SITE}/login`)} style={{ minHeight: 48, alignItems: "center", justifyContent: "center" }}>
        <T style={{ textDecorationLine: "underline" }}>{t("Ada masalah saat masuk? Buka di web", "Trouble signing in? Open on the web", "ログインできないときはウェブへ")}</T>
      </Tap>
      <Button tone="line" label={t("Daftar akun baru", "Create an account", "新しく登録する")} onPress={() => router.replace("/daftar")} />
    </Page>
  );
}
