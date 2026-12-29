/**
 * Panel chat Manabi Sensei. Siswa dijawab AI Tutor yang sama dengan web, pengunjung tanpa akun dijawab chat pengunjung (/site/sensei).
 * Bahasa jawabannya selalu bahasa aplikasi.
 */
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, ScrollView, type ScrollViewInstance, StyleSheet, TextInput, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, load, reason, SITE } from "@/lib/api";
import { atom, useAtom } from "@/lib/atom";
import { useSay, type Say } from "@/lib/i18n";
import { LINE } from "@/lesson/lines";
import { IMG } from "./art";
import { examName } from "./marquee";
import { useMic } from "./listen";
import { Icon, Notice, Pic, T, Tap } from "./parts";
import { C, F } from "./theme";
import { router } from "expo-router";

type Message = { id: string; role: string; content: string; links?: string[] };
type Talk = { id: string | null; messages: Message[] };
const talkAtom = atom<Talk>("chat", { id: null, messages: [] }, true);

/** Percakapan pengunjung, belum ada akunnya. */
const guestAtom = atom<Talk>("chat-guest", { id: null, messages: [] });
/** Pesan terakhir yang ikut dikirim sebagai konteks, sama dengan batas di server. */
const SENT = 9;
/** Halaman yang ditunjuk Sensei (kunci yang sama dengan GUIDE_HREF di web). Yang ada di aplikasi dibuka di aplikasi. */
const PLACE: Record<string, { name: (t: Say) => string; href: string; web?: true }> = {
  register: { name: (t) => t("Daftar akun", "Create an account", "登録する"), href: "/daftar" },
  login: { name: (t) => t("Masuk", "Sign in", "ログイン"), href: "/masuk" },
  program: { name: (t) => t("Lihat semua program", "See all programs", "プログラムを見る"), href: "/explore" },
  jlpt: { name: (t) => examName(t, "jlpt"), href: "/lihat/jlpt" },
  jft: { name: (t) => examName(t, "jft"), href: "/lihat/jft" },
  ...Object.fromEntries((["intro", "kanji", "grammar", "vocabulary", "reading", "choukai"] as const).map((l) => [l, { name: () => LINE[l].name, href: `/lihat/${l}` }])),
  exam: { name: () => "Smart Exam Room", href: "/exam" },
  planner: { name: () => "Study Planner", href: "/planner", web: true },
  curriculum: { name: (t) => t("Kurikulum MANABI", "MANABI curriculum", "カリキュラム"), href: "/about/kurikulum", web: true },
  sources: { name: (t) => t("Sumber dan lisensi", "Sources and licences", "出典とライセンス"), href: "/sources", web: true },
};

/** Jawaban AI: **tebal** dan `kode` ditulis tebal, penanda judul dan daftar dirapikan. */
export function Answer({ text, color = C.ink }: { text: string; color?: string }) {
  return text.trim().split(/\n{2,}/).map((block, i) => (
    <T key={i} selectable color={color} style={i ? { marginTop: 10 } : null}>
      {block.replace(/^#{1,4}\s+/gm, "").replace(/^\s*[-*]\s+/gm, "• ").split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((x, j) => (/^(\*\*|`)/.test(x) ? <T key={j} bold color={color} style={{ fontFamily: /[ぁ-ヿ一-龯]/.test(x) ? F.z : F.b }}>{x.replace(/^\*\*|\*\*$|^`|`$/g, "")}</T> : x))}
    </T>
  ));
}

type Props = { about?: string; /** Soal yang sedang dibuka. rule = aturan sebelum soalnya dijawab, supaya Sensei hanya memberi petunjuk. */ question?: { id: string; rule?: string; quick: string[] }; guest: boolean; full: boolean; grow: () => void; close: () => void };
export function Chat({ about, question, guest, full, grow, close }: Props) {
  const { lang, t } = useSay();
  const inset = useSafeAreaInsets();
  const box = guest ? guestAtom : talkAtom;
  const talk = useAtom(box);
  const [text, setText] = useState("");
  const [asked, setAsked] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [off, setOff] = useState(false);
  const list = useRef<ScrollViewInstance>(null);
  const mic = useMic(lang, setText);
  useEffect(() => {
    load<{ configured: boolean }>(guest ? "/site/sensei" : "/ai/status").then((s) => setOff(!s.configured)).catch(() => undefined);
  }, [guest]);
  const send = async (q: string) => {
    const content = q.trim();
    if (!content || asked) return;
    setAsked(content);
    setText("");
    setError(null);
    try {
      if (guest) {
        const mine: Message = { id: `u${Date.now()}`, role: "user", content };
        const messages = [...guestAtom.get().messages, mine];
        const r = await api<{ reply: string; links: string[] }>("/site/sensei/messages", { method: "POST", body: { lang, messages: messages.slice(-SENT).map((m) => ({ role: m.role, content: m.content.slice(0, 2000) })) } });
        guestAtom.set({ id: null, messages: [...messages, { id: `a${Date.now()}`, role: "assistant", content: r.reply, links: r.links }].slice(-40) });
      } else {
        const id = talkAtom.get().id;
        const r = await api<{ id: string; messages: Message[] }>("/ai/tutor/messages", { method: "POST", body: { content: question?.rule ? `${content}\n\n(${question.rule})` : content, lang, ...(question && { question_id: question.id }), ...(id && { conversation_id: id }) } });
        talkAtom.set({ id: r.id, messages: r.messages.map(({ id, role, content }) => ({ id, role, content })) });
      }
    } catch (e) {
      setError(reason(e, t));
      setText(content); // pertanyaannya tidak hilang
    } finally {
      setAsked(null);
    }
  };
  const quick = question ? question.quick : guest
    ? [t("Saya mulai dari mana?", "Where do I start?", "どこから始めればいいですか"), t("Program apa saja di MANABI?", "What programs does MANABI have?", "MANABIにはどんなプログラムがありますか"), t("Ajari saya satu sapaan Jepang", "Teach me a Japanese greeting", "あいさつをひとつ教えてください")]
    : about
      ? [t(`Jelaskan ${about} dengan mudah`, `Explain ${about} simply`, `「${about}」をやさしく説明してください`), t(`Beri contoh memakai ${about}`, `Give examples using ${about}`, `「${about}」の例を教えてください`), t(`Kesalahan yang sering terjadi dengan ${about}`, `Common mistakes with ${about}`, `「${about}」でよくある間違いは？`)]
      : [t("Apa bedanya は dan が?", "How do は and が differ?", "「は」と「が」の違いは？"), t("Kapan memakai ています?", "When do I use ています?", "「ています」はいつ使いますか"), t("Bagaimana menyapa guru di pagi hari?", "How do I greet a teacher in the morning?", "朝、先生にどうあいさつしますか")];
  const empty = !talk.messages.length && !asked;
  const follow = ({ href, web }: (typeof PLACE)[string]) => {
    if (web) return void WebBrowser.openBrowserAsync(SITE + href);
    close();
    router.push(href as "/");
  };
  return (
    <KeyboardAvoidingView behavior="padding" testID="chat-panel" style={[s.panel, full && { borderTopLeftRadius: 0, borderTopRightRadius: 0 }]}>
      <View style={[s.head, full && { paddingTop: inset.top + 6 }]}>
        <Pic source={IMG.sensei} style={{ width: 38, height: 38, borderRadius: 11 }} />
        <View style={{ flex: 1 }}>
          <T jp size={18} color={C.white}>Manabi Sensei</T>
          <T size={12} color={C.white}>{guest ? t("Jawaban siap pakai, bukan dari AI", "Prepared answers, not from AI", "用意した答えです（AIではありません）") : t("Jawaban ditulis AI dan bisa keliru", "Written by AI, can be wrong", "AIの回答は間違うことがあります")}</T>
        </View>
        <Tap testID="chat-grow" accessibilityLabel={full ? t("Kecilkan", "Make smaller", "小さくする") : t("Besarkan", "Make bigger", "大きくする")} onPress={grow} style={s.tool}><Icon name="big" size={20} color={C.white} /></Tap>
        <Tap testID="chat-close" accessibilityLabel={t("Tutup chat", "Close chat", "チャットを閉じる")} onPress={close} style={s.tool}><Icon name="down" size={22} color={C.white} /></Tap>
      </View>
      <ScrollView ref={list} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 12 }} onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })} keyboardShouldPersistTaps="handled">
        {off && <Notice>{t("Manabi Sensei sedang tidak bisa menjawab. Fitur AI di MANABI belum aktif.", "Manabi Sensei can't answer right now. AI in MANABI is not switched on.", "今、マナビ先生は答えられません。AI機能が有効になっていません。")}</Notice>}
        {empty && <View style={s.answer}><T>{t("Halo! Mau tanya apa tentang bahasa Jepang atau MANABI?", "Hello! What would you like to ask about Japanese or MANABI?", "こんにちは！日本語やMANABIについて、何でも聞いてください。")}</T></View>}
        {talk.messages.map((m) =>
          m.role === "user" ? (
            <Mine key={m.id} text={m.content.split("\n\n(")[0]} />
          ) : (
            <View key={m.id} style={s.answer}>
              <Answer text={m.content} />
              {!!m.links?.length && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 }}>{m.links.flatMap((k) => (PLACE[k] ? [<Tap key={k} testID={`link-${k}`} onPress={() => follow(PLACE[k])} style={s.quick}><T bold size={14}>{PLACE[k].name(t)}</T></Tap>] : []))}</View>}
            </View>
          ),
        )}
        {asked && <Mine text={asked} />}
        {asked && <View style={[s.answer, { flexDirection: "row", gap: 10, alignItems: "center" }]}><ActivityIndicator color={C.indigo} /><T>{t("Sensei sedang menulis", "Sensei is writing", "先生が書いています")}</T></View>}
        {error && <Notice>{error}</Notice>}
        {mic.failed && <Notice>{t("Suara belum bisa dipakai. Periksa izin mikrofon di pengaturan ponselmu.", "Voice isn't available. Check the microphone permission in your phone settings.", "音声入力が使えません。マイクの許可を確認してください。")}</Notice>}
        {talk.messages.length > 0 && !asked && <Tap onPress={() => box.set({ id: null, messages: [] })} style={{ minHeight: 44, alignSelf: "center", justifyContent: "center" }}><T size={15} style={{ textDecorationLine: "underline" }}>{t("Mulai percakapan baru", "Start a new conversation", "新しい会話を始める")}</T></Tap>}
      </ScrollView>
      {(empty || about) && !asked && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingBottom: 10 }} keyboardShouldPersistTaps="handled">
          {quick.map((q, i) => <Tap key={q} testID={`quick-${i}`} disabled={off} onPress={() => void send(q)} style={s.quick}><T bold size={14}>{q}</T></Tap>)}
        </ScrollView>
      )}
      <View style={[s.input, { paddingBottom: Math.max(inset.bottom, 10) + 4 }]}>
        <TextInput testID="question" accessibilityLabel={t("Tulis pertanyaan", "Write a question", "質問を書く")} placeholder={mic.on ? t("Silakan bicara", "Go ahead, speak", "どうぞ話してください") : t("Tulis pertanyaanmu", "Write your question", "質問を書く")} placeholderTextColor="#4b5563" value={text} onChangeText={setText} multiline maxLength={2000} style={s.field} editable={!off} />
        <Tap testID="send" disabled={off || !!asked} accessibilityLabel={text.trim() && !mic.on ? t("Kirim", "Send", "送る") : mic.on ? t("Selesai bicara", "Stop speaking", "話し終える") : t("Bertanya dengan suara", "Ask by voice", "声で質問する")} onPress={() => (text.trim() && !mic.on ? void send(text) : void mic.toggle())} style={[s.send, mic.on && { backgroundColor: C.indigo }]}>
          <Icon name={mic.on ? "stop" : text.trim() ? "send" : "mic"} size={22} color={C.white} />
        </Tap>
      </View>
    </KeyboardAvoidingView>
  );
}
const Mine = ({ text }: { text: string }) => <View style={s.mine}><T color={C.white}>{text}</T></View>;
const s = StyleSheet.create({
  panel: { flex: 1, backgroundColor: C.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: "hidden" },
  head: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.indigo, paddingLeft: 16, paddingRight: 8, paddingVertical: 8 },
  tool: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  mine: { alignSelf: "flex-end", maxWidth: "82%", backgroundColor: C.indigo, borderRadius: 18, borderBottomRightRadius: 4, paddingHorizontal: 15, paddingVertical: 11 },
  answer: { alignSelf: "flex-start", maxWidth: "94%", backgroundColor: C.mist, borderRadius: 18, borderBottomLeftRadius: 4, paddingHorizontal: 15, paddingVertical: 13 },
  quick: { minHeight: 44, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1.5, borderColor: C.edge, backgroundColor: C.white, justifyContent: "center" },
  input: { flexDirection: "row", gap: 10, paddingHorizontal: 16, paddingTop: 8, alignItems: "flex-end", borderTopWidth: 1, borderColor: C.line },
  field: { flex: 1, minHeight: 50, maxHeight: 130, borderRadius: 25, borderWidth: 1.5, borderColor: C.edge, paddingHorizontal: 18, paddingVertical: 12, fontFamily: F.r, fontSize: 16, color: C.ink },
  send: { width: 50, height: 50, borderRadius: 25, backgroundColor: C.red, alignItems: "center", justifyContent: "center" },
});
