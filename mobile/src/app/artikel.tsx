import { useState } from "react";
import { TextInput } from "react-native";
import { useAtom } from "@/lib/atom";
import { useSay } from "@/lib/i18n";
import { markedAtom, readAtom, useNews } from "@/lib/texts";
import { Chips, kit } from "@/ui/kit";
import { NewsList } from "@/ui/news";
import { Page } from "@/ui/page";
import { Sources, T } from "@/ui/parts";
import { F } from "@/ui/theme";

/** Artikel & Bacaan: berita Jepang asli yang bisa dibaca dan didengar. */
export default function Articles() {
  const { t } = useSay();
  const [q, setQ] = useState("");
  const [show, setShow] = useState<"all" | "open" | "saved">("all");
  const read = useAtom(readAtom);
  const marked = useAtom(markedAtom);
  const list = useNews(q).filter((n) => (show === "all" ? true : show === "open" ? read[n.id] && !read[n.id].done : marked.includes(n.id)));
  return (
    <Page title={t("Artikel & Bacaan", "Articles & Reading", "記事と読みもの")} about={t("Berita asli berbahasa Jepang", "Real news in Japanese", "本物の日本語ニュース")}>
      <TextInput testID="news-find" accessibilityLabel={t("Cari judul berita", "Search titles", "見出しを探す")} placeholder={t("Cari judul berita", "Search titles", "見出しを探す")} placeholderTextColor="#4b5563" value={q} onChangeText={setQ} autoCorrect={false} style={[kit.field, { fontFamily: F.r }]} />
      <Chips testID="news" list={[{ id: "all" as const, label: t("Semua", "All", "すべて") }, { id: "open" as const, label: t("Sedang dibaca", "Reading", "読書中") }, { id: "saved" as const, label: t("Disimpan", "Saved", "保存") }]} value={show} set={setShow} />
      {list.length ? <NewsList list={list} /> : <T>{q.trim() ? t("Tidak ada judul yang cocok.", "No title matches.", "見つかりませんでした。") : show === "open" ? t("Belum ada yang sedang dibaca. Pilih satu berita dari Semua.", "Nothing in progress. Pick one from All.", "読書中のニュースはありません。") : t("Belum ada yang disimpan. Tekan Simpan di atas beritanya.", "Nothing saved. Tap Save at the top of an article.", "保存したニュースはありません。")}</T>}
      <T size={14}>{t("Menit membaca dan berita yang disimpan tercatat di ponsel ini.", "Reading minutes and saved articles are kept on this phone.", "読んだ時間と保存したニュースは、この端末に記録されます。")}</T>
      <Sources kind="all" />
    </Page>
  );
}
