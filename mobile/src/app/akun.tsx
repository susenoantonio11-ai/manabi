import Constants from "expo-constants";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { View } from "react-native";
import { api, SITE } from "@/lib/api";
import { LANGS, LANG_NAME, langAtom, useSay } from "@/lib/i18n";
import { outbox } from "@/lib/outbox";
import { schedule } from "@/lib/remind";
import { useAtom } from "@/lib/atom";
import { forget, signOut, useSession } from "@/lib/session";
import { useSubmit } from "@/ui/form";
import { Page } from "@/ui/page";
import { Button, Field, Icon, Notice, T, Tap } from "@/ui/parts";
import { C } from "@/ui/theme";

export default function Account() {
  const { lang, t } = useSay();
  const { user, student } = useSession();
  const waiting = useAtom(outbox).length;
  const [remove, setRemove] = useState(false);
  const [password, setPassword] = useState("");
  const out = useSubmit();
  const del = useSubmit();
  return (
    <Page color={C.coral} title={t("Akun", "Account", "アカウント")} about={[user?.email, student?.student_id].filter(Boolean).join("\n")}>
      <T jp size={20}>{t("Bahasa aplikasi", "App language", "アプリの言語")}</T>
      <View>
        {LANGS.map((l) => (
          <Tap key={l} testID={`lang-${l}`} accessibilityRole="radio" accessibilityState={{ checked: l === lang }} onPress={() => { langAtom.set(l); void schedule().catch(() => undefined); }} style={{ minHeight: 54, flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderColor: C.line }}>
            <T bold={l === lang} style={{ flex: 1 }}>{LANG_NAME[l]}</T>
            {l === lang && <Icon name="check" />}
          </Tap>
        ))}
      </View>
      {out.error && <Notice>{out.error}</Notice>}
      {waiting > 0 && <Notice>{t(`Ada ${waiting} hasil belajar yang belum terkirim. Sambungkan internet dulu sebelum keluar.`, `${waiting} results haven't been sent yet. Connect to the internet before signing out.`, `まだ送信していない記録が${waiting}件あります。`)}</Notice>}
      <Button testID="sign-out" tone="indigo" busy={out.busy} label={t("Keluar", "Sign out", "ログアウト")} onPress={() => void out.submit(signOut)} />
      <Button tone="line" label={t("Sumber dan lisensi", "Sources and licences", "出典とライセンス")} onPress={() => void WebBrowser.openBrowserAsync(`${SITE}/sources`)} />
      <T jp size={20} style={{ marginTop: 14 }}>{t("Hapus akun", "Delete account", "アカウントの削除")}</T>
      <T>{t("Akun, ID Siswa, nilai, kehadiran, dan catatanmu dihapus untuk selamanya, di aplikasi dan di web. Ini tidak bisa dibatalkan.", "Your account, Student ID, grades, attendance, and notes are deleted for good, in the app and on the web. This can't be undone.", "アカウント、学生ID、成績、出席、ノートがアプリとウェブから完全に消えます。元には戻せません。")}</T>
      {!remove ? (
        <Button testID="delete-open" tone="line" label={t("Saya mau menghapus akun", "I want to delete my account", "アカウントを削除したい")} onPress={() => setRemove(true)} />
      ) : (
        <>
          <Field testID="delete-password" label={t("Kata sandi akunmu", "Your account password", "アカウントのパスワード")} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />
          {del.error && <Notice>{del.error}</Notice>}
          <Button testID="delete" busy={del.busy} disabled={!password} label={t("Hapus akun selamanya", "Delete for good", "完全に削除する")} onPress={() => void del.submit(async () => { await api("/users/me", { method: "DELETE", body: { password } }); forget(); })} />
          <Button tone="line" label={t("Batal", "Cancel", "やめる")} onPress={() => { setRemove(false); setPassword(""); }} />
        </>
      )}
      <T size={14} style={{ textAlign: "center", marginTop: 10 }}>{`MANABI ${Constants.expoConfig?.version ?? ""}`}</T>
    </Page>
  );
}
