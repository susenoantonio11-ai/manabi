/** Tanya Manabi Sensei. Jawabannya dari AI Tutor yang sama dengan web, dalam bahasa aplikasi. */
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, ScrollView, type ScrollViewInstance, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, load, reason } from "@/lib/api";
import { atom, useAtom } from "@/lib/atom";
import { useSay } from "@/lib/i18n";
import { IMG } from "./art";
import { useScale } from "./hooks";
import { useMic } from "./listen";
import { Icon, Notice, Pic, Round, T, Tap } from "./parts";
import { C, F } from "./theme";
import { router } from "expo-router";

type Message = { id: string; role: string; content: string };
type Talk = { id: string | null; messages: Message[] };
const talkAtom = atom<Talk>("chat", { id: null, messages: [] }, true);

/** Jawaban AI: **tebal** dan `kode` ditulis tebal, penanda judul dan daftar dirapikan. */
export function Answer({ text, color = C.ink }: { text: string; color?: string }) {
  return text.trim().split(/\n{2,}/).map((block, i) => (
    <T key={i} selectable color={color} style={i ? { marginTop: 10 } : null}>
      {block.replace(/^#{1,4}\s+/gm, "").replace(/^\s*[-*]\s+/gm, "• ").split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((x, j) => (/^(\*\*|`)/.test(x) ? <T key={j} bold color={color} style={{ fontFamily: /[ぁ-ヿ一-龯]/.test(x) ? F.z : F.b }}>{x.replace(/^\*\*|\*\*$|^`|`$/g, "")}</T> : x))}
    </T>
  ));
}

export function Chat({ about }: { about?: string }) {
  const { lang, t } = useSay();
  const inset = useSafeAreaInsets();
  const { width, short } = useScale();
  const talk = useAtom(talkAtom);
  const [text, setText] = useState("");
  const [asked, setAsked] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [off, setOff] = useState(false);
  const box = useRef<ScrollViewInstance>(null);
  const mic = useMic(lang, setText);
  useEffect(() => {
    load<{ configured: boolean }>("/ai/status").then((s) => setOff(!s.configured)).catch(() => undefined);
  }, []);
  const send = async (q: string) => {
    const content = q.trim();
    if (!content || asked) return;
    setAsked(content);
    setText("");
    setError(null);
    try {
      const r = await api<{ id: string; messages: Message[] }>("/ai/tutor/messages", { method: "POST", body: { content, lang, ...(talkAtom.get().id && { conversation_id: talkAtom.get().id }) } });
      talkAtom.set({ id: r.id, messages: r.messages.map(({ id, role, content }) => ({ id, role, content })) });
    } catch (e) {
      setError(reason(e, t));
      setText(content); // pertanyaannya tidak hilang
    } finally {
      setAsked(null);
    }
  };
  const quick = about
    ? [t(`Jelaskan ${about} dengan mudah`, `Explain ${about} simply`, `「${about}」をやさしく説明してください`), t(`Beri contoh memakai ${about}`, `Give examples using ${about}`, `「${about}」の例を教えてください`), t(`Kesalahan yang sering terjadi dengan ${about}`, `Common mistakes with ${about}`, `「${about}」でよくある間違いは？`)]
    : [t("Apa bedanya は dan が?", "How do は and が differ?", "「は」と「が」の違いは？"), t("Kapan memakai ています?", "When do I use ています?", "「ています」はいつ使いますか"), t("Bagaimana menyapa guru di pagi hari?", "How do I greet a teacher in the morning?", "朝、先生にどうあいさつしますか")];
  const empty = !talk.messages.length && !asked;
  const art = Math.min(width * 0.7, short ? 220 : 290);
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: C.lavender }}>
      <View style={{ height: inset.top + art * 0.94, overflow: "hidden" }}>
        <View style={{ position: "absolute", right: -60, top: inset.top + 4, width: art * 1.25, height: art * 1.25, borderRadius: art, backgroundColor: C.white }} />
        <Pic source={IMG.explain} accessibilityLabel={t("Manabi Sensei menjelaskan sambil mengangkat kedua tangan", "Manabi Sensei explaining with both hands raised", "両手を上げて説明するマナビ先生")} style={{ position: "absolute", right: -22, top: inset.top + 2, width: art, height: (art * 1220) / 1194 }} />
        {about && <View style={{ position: "absolute", left: 10, top: inset.top + 4 }}><Round icon="back" label={t("Kembali ke pelajaran", "Back to the lesson", "授業にもどる")} onPress={() => router.back()} testID="back" /></View>}
        <T jp size={short ? 26 : 32} style={{ position: "absolute", left: 24, top: inset.top + (about ? 56 : 16), width: width * 0.44 }}>{t("Tanya saja, jangan ragu.", "Just ask, don't be shy.", "気軽に聞いてください。")}</T>
      </View>
      <View style={s.panel}>
        <ScrollView ref={box} style={{ flex: 1 }} contentContainerStyle={{ padding: 20, gap: 12 }} onContentSizeChange={() => box.current?.scrollToEnd({ animated: false })} keyboardShouldPersistTaps="handled">
          {off && <Notice>{t("Manabi Sensei sedang tidak bisa menjawab. Fitur AI di MANABI belum aktif.", "Manabi Sensei can't answer right now. AI in MANABI is not switched on.", "今、マナビ先生は答えられません。AI機能が有効になっていません。")}</Notice>}
          {empty && <T>{t("Tulis pertanyaanmu tentang bahasa Jepang, atau pilih satu di bawah ini.", "Write a question about Japanese, or pick one below.", "日本語についての質問を書くか、下から選んでください。")}</T>}
          {talk.messages.map((m) => (m.role === "user" ? <Mine key={m.id} text={m.content} /> : <View key={m.id} style={s.answer}><Answer text={m.content} /></View>))}
          {asked && <Mine text={asked} />}
          {asked && <View style={[s.answer, { flexDirection: "row", gap: 10, alignItems: "center" }]}><ActivityIndicator color={C.indigo} /><T>{t("Sensei sedang menulis", "Sensei is writing", "先生が書いています")}</T></View>}
          {error && <Notice>{error}</Notice>}
          {mic.failed && <Notice>{t("Suara belum bisa dipakai. Periksa izin mikrofon di pengaturan ponselmu.", "Voice isn't available. Check the microphone permission in your phone settings.", "音声入力が使えません。マイクの許可を確認してください。")}</Notice>}
          {talk.messages.length > 0 && !asked && <Tap onPress={() => talkAtom.set({ id: null, messages: [] })} style={{ minHeight: 44, alignSelf: "center", justifyContent: "center" }}><T size={15} style={{ textDecorationLine: "underline" }}>{t("Mulai percakapan baru", "Start a new conversation", "新しい会話を始める")}</T></Tap>}
        </ScrollView>
        {(empty || about) && !asked && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingBottom: 10 }} keyboardShouldPersistTaps="handled">
            {quick.map((q, i) => (
              <Tap key={q} testID={`quick-${i}`} disabled={off} onPress={() => void send(q)} style={s.quick}><T bold size={15}>{q}</T></Tap>
            ))}
          </ScrollView>
        )}
        <View style={[s.input, { paddingBottom: about ? inset.bottom : 0 }]}>
          <TextInput testID="question" accessibilityLabel={t("Tulis pertanyaan", "Write a question", "質問を書く")} placeholder={mic.on ? t("Silakan bicara", "Go ahead, speak", "どうぞ話してください") : t("Tulis pertanyaanmu", "Write your question", "質問を書く")} placeholderTextColor="#4b5563" value={text} onChangeText={setText} multiline maxLength={2000} style={s.field} editable={!off} />
          <Tap testID="send" disabled={off || !!asked} accessibilityLabel={text.trim() && !mic.on ? t("Kirim", "Send", "送る") : mic.on ? t("Selesai bicara", "Stop speaking", "話し終える") : t("Bertanya dengan suara", "Ask by voice", "声で質問する")} onPress={() => (text.trim() && !mic.on ? void send(text) : void mic.toggle())} style={[s.send, mic.on && { backgroundColor: C.indigo }]}>
            <Icon name={mic.on ? "stop" : text.trim() ? "send" : "mic"} size={24} color={C.white} />
          </Tap>
        </View>
        <T size={13} style={{ textAlign: "center", paddingVertical: 8 }}>{t("Jawaban ditulis AI dan bisa keliru.", "Answers are written by AI and can be wrong.", "回答はAIが書いたもので、間違うことがあります。")}</T>
      </View>
    </KeyboardAvoidingView>
  );
}
const Mine = ({ text }: { text: string }) => <View style={s.mine}><T color={C.white}>{text}</T></View>;
const s = StyleSheet.create({
  panel: { flex: 1, backgroundColor: C.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: "hidden" },
  mine: { alignSelf: "flex-end", maxWidth: "82%", backgroundColor: C.indigo, borderRadius: 20, borderBottomRightRadius: 4, paddingHorizontal: 16, paddingVertical: 12 },
  answer: { alignSelf: "flex-start", maxWidth: "94%", backgroundColor: C.mist, borderRadius: 20, borderTopLeftRadius: 4, paddingHorizontal: 16, paddingVertical: 14 },
  quick: { minHeight: 46, paddingHorizontal: 16, borderRadius: 24, borderWidth: 2, borderColor: C.indigo, justifyContent: "center" },
  input: { flexDirection: "row", gap: 10, paddingHorizontal: 20, alignItems: "flex-end" },
  field: { flex: 1, minHeight: 56, maxHeight: 130, borderRadius: 28, borderWidth: 2, borderColor: "#aeb5cc", paddingHorizontal: 20, paddingVertical: 14, fontFamily: F.r, fontSize: 16, color: C.ink },
  send: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.red, alignItems: "center", justifyContent: "center" },
});
