import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import PROGRAMS from "@/content/programs.json";
import { api, reason, SITE, useLoad } from "@/lib/api";
import { pick, useSay } from "@/lib/i18n";
import { check, signOut, useSession } from "@/lib/session";
import { strong, useSubmit } from "@/ui/form";
import { Page } from "@/ui/page";
import { Button, Field, Notice, T, Tap } from "@/ui/parts";
import { C } from "@/ui/theme";

type Program = { slug: string; has_levels: boolean; packages: { is_paid: boolean }[] };
const LEVELS = ["N5", "N4", "N3", "N2", "N1"];

export default function ChooseProgram() {
  const { lang, t } = useSay();
  const { user, student } = useSession();
  const { data, error: failed, reload } = useLoad<Program[]>("/programs");
  const [slug, setSlug] = useState<string | null>(null);
  const [level, setLevel] = useState("N5");
  const [name, setName] = useState(user?.display_name ?? "");
  const [password, setPassword] = useState("");
  const { busy, error, submit } = useSubmit();
  const p = data?.find((x) => x.slug === slug);
  const known = (data ?? []).filter((x) => x.slug in PROGRAMS);
  const text = (s: string) => PROGRAMS[s as keyof typeof PROGRAMS];
  const web = !!p?.packages.length;
  const ready = !!p && (!!student || (name.trim().length > 0 && strong(password, 8)));
  const enroll = () =>
    void submit(async () => {
      await api("/programs/enroll", { method: "POST", body: { program: slug, ...(p!.has_levels && { level }), ...(!student && { full_name: name, target_level: level, password }) } });
      await check();
    });
  return (
    <Page back={false} color={C.peach} title={t("Pilih program belajarmu", "Choose your program", "プログラムを選ぶ")} about={t("Programnya bisa ditambah lagi nanti di web.", "You can add more later on the web.", "あとからウェブで追加できます。")}>
      {!data && (failed ? (<><Notice>{reason(failed, t)}</Notice><Button tone="indigo" label={t("Coba lagi", "Try again", "もう一度")} onPress={reload} /></>) : <ActivityIndicator size="large" color={C.indigo} />)}
      {known.map((x) => {
        const on = x.slug === slug;
        return (
          <Tap key={x.slug} testID={`program-${x.slug}`} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setSlug(x.slug)} style={[s.card, on && { borderColor: C.indigo, backgroundColor: C.mist }]}>
            <T bold size={17}>{pick(lang, text(x.slug).name)}</T>
            <T size={15}>{pick(lang, text(x.slug).body)}</T>
            {!x.packages.length && <T bold size={14}>{t("Tanpa biaya untuk saat ini", "No charge for now", "現在は無料です")}</T>}
          </Tap>
        );
      })}
      {p && web && (
        <>
          <T>{t("Program ini punya pilihan paket. Pilih paketnya di web, lalu kembali ke aplikasi.", "This program has packages. Choose one on the web, then come back.", "このプログラムはウェブでプランを選んでください。")}</T>
          <Button label={t("Buka di web", "Open on the web", "ウェブで開く")} onPress={() => void WebBrowser.openBrowserAsync(`${SITE}/program`).then(() => check())} />
        </>
      )}
      {p && !web && (
        <>
          {(p.has_levels || !student) && (
            <View style={{ gap: 8 }}>
              <T bold size={15}>{t("Target level", "Target level", "目標レベル")}</T>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {LEVELS.map((l) => (
                  <Tap key={l} accessibilityRole="radio" accessibilityState={{ checked: l === level }} accessibilityLabel={l} onPress={() => setLevel(l)} style={[s.level, l === level && { backgroundColor: C.indigo, borderColor: C.indigo }]}>
                    <T bold color={l === level ? C.white : C.ink}>{l}</T>
                  </Tap>
                ))}
              </View>
            </View>
          )}
          {!student && (
            <>
              <Field testID="full-name" label={t("Nama lengkap", "Full name", "氏名")} value={name} onChangeText={setName} maxLength={120} />
              <Field testID="student-password" label={t("Buat kata sandi ID Siswa", "Create a Student ID password", "学生IDのパスワードを作る")} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="new-password" />
              <T size={15}>{t("Minimal 8 karakter, berisi huruf dan angka. ID Siswa langsung terbit setelah ini.", "At least 8 characters, with letters and numbers. Your Student ID is issued right after this.", "8文字以上で、文字と数字を入れてください。学生IDはすぐに発行されます。")}</T>
            </>
          )}
          {error && <Notice>{error}</Notice>}
          <Button testID="enroll" busy={busy} disabled={!ready} label={t("Mulai belajar", "Start learning", "学習を始める")} onPress={enroll} />
        </>
      )}
      <Button tone="line" label={t("Keluar", "Sign out", "ログアウト")} onPress={() => void submit(signOut)} />
    </Page>
  );
}
const s = StyleSheet.create({
  card: { borderWidth: 2, borderColor: C.edge, borderRadius: 18, padding: 16, gap: 4 },
  level: { flex: 1, minHeight: 50, borderRadius: 14, borderWidth: 2, borderColor: C.edge, alignItems: "center", justifyContent: "center" },
});
