import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { ZenKakuGothicNew_700Bold } from "@expo-google-fonts/zen-kaku-gothic-new/700Bold";
import { ZenKakuGothicNew_900Black } from "@expo-google-fonts/zen-kaku-gothic-new/900Black";
import { useFonts } from "expo-font";
import * as Notifications from "expo-notifications";
import { Stack, router } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { AppState, Platform, View } from "react-native";
import { pullDue } from "@/lib/cards";
import { langAtom, say } from "@/lib/i18n";
import { flush } from "@/lib/outbox";
import { LATER, schedule, snooze, urlOf } from "@/lib/remind";
import { check, useSession } from "@/lib/session";
import { touch } from "@/ui/hooks";
import { F } from "@/ui/theme";

void SplashScreen.preventAutoHideAsync();

/** Yang tertunda dikirim, kartu dari web diambil, pengingat disusun ulang. Gagal = dicoba lagi saat aplikasi dibuka berikutnya. */
async function sync() {
  const s = await check().catch(() => null);
  if (s?.state !== "in") return;
  await flush();
  const lang = langAtom.get();
  await pullDue(lang, say(lang)("Dari kelas di web", "From class on the web", "ウェブの授業から")).catch(() => undefined);
  await schedule().catch(() => undefined);
}
/** Pengingat yang ditekan membuka pelajarannya. */
function open(r: Notifications.NotificationResponse | null) {
  if (!r) return;
  if (r.actionIdentifier === LATER) return void snooze(r.notification.request.content);
  const url = urlOf(r);
  if (url) router.push(url as "/");
  Notifications.clearLastNotificationResponse();
}

export default function Root() {
  const [fonts, broken] = useFonts({ [F.r]: Inter_400Regular, [F.m]: Inter_600SemiBold, [F.b]: Inter_700Bold, [F.y]: ZenKakuGothicNew_700Bold, [F.z]: ZenKakuGothicNew_900Black });
  const { state } = useSession();
  const ready = (fonts || !!broken) && state !== "start";
  useEffect(() => {
    void sync();
    const sub = AppState.addEventListener("change", (s) => s === "active" && void sync());
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!ready) return;
    // Yang belum masuk selalu mulai dari layar pembuka, juga setelah keluar akun
    if (state === "out") router.replace("/mulai");
    void SplashScreen.hideAsync();
  }, [ready, state]);
  useEffect(() => {
    if (!ready || state !== "in" || Platform.OS === "web") return;
    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [ready, state]);
  if (!ready) return null;
  return (
    <View style={{ flex: 1 }} onTouchStart={touch}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, animation: "slide_from_right" }}>
        <Stack.Protected guard={state === "in"}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="kelas/[line]/[id]" options={{ animation: "slide_from_bottom" }} />
          <Stack.Screen name="tanya" />
          <Stack.Screen name="pengingat" />
          <Stack.Screen name="rapor" />
          <Stack.Screen name="unduhan" />
          <Stack.Screen name="akun" />
        </Stack.Protected>
        <Stack.Protected guard={state === "out"}>
          <Stack.Screen name="mulai" />
          <Stack.Screen name="masuk" />
          <Stack.Screen name="daftar" />
        </Stack.Protected>
        <Stack.Protected guard={state === "program"}>
          <Stack.Screen name="program" />
        </Stack.Protected>
        <Stack.Protected guard={state === "student"}>
          <Stack.Screen name="siswa" />
        </Stack.Protected>
      </Stack>
    </View>
  );
}
