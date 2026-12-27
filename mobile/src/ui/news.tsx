/** Daftar berita: judul, lama membaca, menit terakhir, dan tombol dengar. */
import { router } from "expo-router";
import { View } from "react-native";
import { useAtom } from "@/lib/atom";
import { LOCALE, useSay } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { readAtom, type NEWS } from "@/lib/texts";
import { Bar, Card } from "./kit";
import { Icon, T, Tap } from "./parts";
import { C } from "./theme";

export function NewsList({ list }: { list: typeof NEWS }) {
  const { lang, t } = useSay();
  const { state } = useSession();
  const read = useAtom(readAtom);
  const open = (id: string, play?: boolean) => router.push(state !== "in" ? "/daftar" : { pathname: "/baca/[id]", params: play ? { id, play: "1" } : { id } });
  return (
    <Card>
      {list.map((n, i) => {
        const e = read[n.id];
        const at = e ? Math.min(n.minutes, Math.max(1, Math.floor(e.seconds / 60))) : 0;
        const day = new Date(`${n.date}T00:00:00`).toLocaleDateString(LOCALE[lang], { day: "numeric", month: "short", year: "numeric" });
        const state = e?.done ? t("selesai", "finished", "読了") : at ? t(`sampai menit ${at}`, `up to minute ${at}`, `${at}分まで`) : "";
        const about = [day, t(`${n.minutes} menit`, `${n.minutes} min`, `${n.minutes}分`), state].filter(Boolean).join(", ");
        return (
          <View key={n.id} style={{ flexDirection: "row", alignItems: "center", borderTopWidth: i ? 1 : 0, borderColor: "#e8eaf1" }}>
            <Tap testID={`news-${i}`} accessibilityLabel={`${n.title}. ${about}`} onPress={() => open(n.id)} style={{ flex: 1, gap: 4, paddingLeft: 16, paddingVertical: 13 }}>
              <T jp size={16.5}>{n.title}</T>
              <T size={13.5}>{about}</T>
              {!!e && <View style={{ marginTop: 3 }}><Bar thin value={e.done ? 1 : e.seconds / (n.minutes * 60)} /></View>}
            </Tap>
            <Tap testID={`news-hear-${i}`} accessibilityLabel={t(`Dengar ${n.title}`, `Listen to ${n.title}`, `「${n.title}」を聞く`)} onPress={() => open(n.id, true)} style={{ width: 72, alignSelf: "stretch", alignItems: "center", justifyContent: "center", gap: 2 }}>
              <Icon name="ear" size={24} color={C.indigo} />
              <T bold size={12.5}>{t("Dengar", "Listen", "聞く")}</T>
            </Tap>
          </View>
        );
      })}
    </Card>
  );
}
