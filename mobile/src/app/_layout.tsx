import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { ZenKakuGothicNew_700Bold } from "@expo-google-fonts/zen-kaku-gothic-new/700Bold";
import { ZenKakuGothicNew_900Black } from "@expo-google-fonts/zen-kaku-gothic-new/900Black";
import { PlusJakartaSans_500Medium } from "@expo-google-fonts/plus-jakarta-sans/500Medium";
import { PlusJakartaSans_700Bold } from "@expo-google-fonts/plus-jakarta-sans/700Bold";
import { PlusJakartaSans_800ExtraBold } from "@expo-google-fonts/plus-jakarta-sans/800ExtraBold";
import { useFonts } from "expo-font";
import * as Notifications from "expo-notifications";
import { Stack, router } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef } from "react";
import { AppState, Platform, View } from "react-native";
import { pullDue } from "@/lib/cards";
import { langAtom, say } from "@/lib/i18n";
import { flush } from "@/lib/outbox";
import { LATER, schedule, snooze, urlOf } from "@/lib/remind";
import { check, useSession } from "@/lib/session";
import { Sensei } from "@/ui/float";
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
  const [fonts, broken] = useFonts({ [F.r]: Inter_400Regular, [F.m]: Inter_600SemiBold, [F.b]: Inter_700Bold, [F.y]: ZenKakuGothicNew_700Bold, [F.z]: ZenKakuGothicNew_900Black, [F.p]: PlusJakartaSans_800ExtraBold, [F.pb]: PlusJakartaSans_700Bold, [F.pm]: PlusJakartaSans_500Medium });
  const { state } = useSession();
  const ready = (fonts || !!broken) && state !== "start";
  const last = useRef<string | null>(null);
  useEffect(() => {
    void sync();
    const sub = AppState.addEventListener("change", (s) => s === "active" && void sync());
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!ready) return;
    // Explore bisa dibuka siapa saja, jadi tiap pergantian status diantar ke layarnya sendiri. Saat baru dibuka, "/" sudah tepat untuk yang sudah masuk
    const to = state === "out" ? "/mulai" : state === "program" ? "/program" : state === "student" ? "/siswa" : last.current ? "/" : null;
    last.current = state;
    if (to) {
      if (router.canDismiss()) router.dismissAll();
      router.replace(to);
    }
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
        {/* Bisa dilihat siapa saja, juga sebelum masuk */}
        <Stack.Screen name="explore" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="lihat/[slug]" />
        <Stack.Screen name="membaca/[part]" />
        <Stack.Screen name="artikel" />
        <Stack.Protected guard={state === "in"}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="cari" />
          <Stack.Screen name="kabar" />
          <Stack.Screen name="depan/[line]" />
          <Stack.Screen name="buku/[line]" />
          <Stack.Screen name="roadmap/[line]" options={{ animation: "slide_from_bottom" }} />
          <Stack.Screen name="kelas/[line]/[id]" options={{ animation: "fade" }} />
          <Stack.Screen name="baca/[id]" />
          <Stack.Screen name="paham/[id]" />
          <Stack.Screen name="atur" options={{ animation: "slide_from_bottom" }} />
          <Stack.Screen name="persiapan" />
          <Stack.Screen name="ujian/[id]" options={{ animation: "fade", gestureEnabled: false }} />
          <Stack.Screen name="hasil/[id]" />
          <Stack.Screen name="analisis/[id]" />
          <Stack.Screen name="belajar/[id]" options={{ animation: "fade" }} />
          <Stack.Screen name="kartu" />
          <Stack.Screen name="tulis" />
          <Stack.Screen name="favorit" />
          <Stack.Screen name="programku" />
          <Stack.Screen name="kehadiran" />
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
      <Sensei />
    </View>
  );
}
