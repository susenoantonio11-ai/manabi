import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, TextInput, View } from "react-native";
import { AIDS, baseRules, COUNTS, fill, FOCUSES, isSim, meaning, relaxed, REVEALS, rowJa, sameRules, setupBody, textOf, type Aid, type Package, type Rules } from "@/exam/model";
import { kindOf, quickOf, saveRules, ticketAtom, usePackages, usePlan, useRules, useSets } from "@/exam/run";
import { reason } from "@/lib/api";
import { useAtom } from "@/lib/atom";
import { useSay } from "@/lib/i18n";
import { Card, Chips, kit, Label, Row } from "@/ui/kit";
import { goBack, Page } from "@/ui/page";
import { Button, Icon, Notice, T, Tap } from "@/ui/parts";
import { Sheet, Toggle } from "@/ui/sheet";
import { C } from "@/ui/theme";
import { Choose } from "@/ui/choose";

/** Atur lebih rinci. Menyimpan tidak memulai ujian: masuknya hanya lewat kartu ujian. */
export default function Setup() {
  const { lang, t } = useSay();
  const { setup: S } = textOf(lang);
  const ticket = useAtom(ticketAtom);
  const kind = kindOf(ticket);
  const quick = quickOf(ticket);
  const saved = useRules(kind, quick).rules;
  const [draft, setDraft] = useState<Rules>(saved);
  const [scale, setScale] = useState(quick.scale);
  const [count, setCount] = useState(quick.count);
  const [picking, setPicking] = useState(false);
  const put = (x: Partial<Rules>) => setDraft((d) => ({ ...d, ...x }));
  const q = { ...quick, scale, count };
  const old = draft.resume !== null;
  const body = setupBody(kind, q, draft, 1);
  const { plan, error, retry } = usePlan(old ? null : body);
  const sets = useSets(true);
  const mine = sets.data?.filter((x) => x.setup.kind === kind && x.setup.exam === q.exam && (kind === "jft" || x.setup.level === q.level) && (isSim(kind) || x.setup.category === q.cat)) ?? [];
  const sim = isSim(kind);
  const noun = kind === "jlpt" ? "paper" : quick.exam === "jft" ? "part" : quick.cat ? "type" : "klass";
  const changed = !sameRules(draft, saved) || scale !== quick.scale || count !== quick.count;
  const blocked = draft.source === "pick" && !old && !draft.packages.length ? S.pickFirst : old && !mine.some((x) => x.id === draft.resume) ? S.pickSet : null;
  const save = () => {
    ticketAtom.set((x) => ({ ...x, scale, count: ticket.act === "sim" ? x.count : { ...x.count, [ticket.act]: count } }));
    saveRules(kind, q, sameRules(draft, baseRules(kind)) ? null : draft);
    goBack();
  };
  const rows = plan?.rows ?? [];
  const on = rows.filter((r) => !draft.off.includes(r.key));
  const times = kind === "quiz" || kind === "prep" ? (["free", "own"] as const) : sim ? (["usual", "own"] as const) : (["usual", "own", "free"] as const);
  const usual = plan ? (sim ? fill(S.timeExam, { n: plan.pace_minutes }) : fill(S.timeEach, { n: plan.pace_minutes })) : sim ? S.timeExamPlain : S.timeEachPlain;
  const timeName = { usual, own: S.timeOwn, free: S.timeFree };
  const sourceNow = old ? "old" : draft.source;
  return (
    <Page title={t("Atur lebih rinci", "More options", "細かい設定")} about={[S.kinds[kind], quick.exam === "jft" ? "" : `N${q.level}`, !sim && q.cat ? (q.exam === "jft" ? S.jftCls : S.cls)[q.cat] : ""].filter(Boolean).join(", ")} foot={
      <View style={{ gap: 6 }}>
        {blocked && changed && <T size={14}>{blocked}</T>}
        <Button testID="setup-save" disabled={!changed || !!blocked} label={changed ? S.save : S.saved} onPress={save} />
      </View>
    }>
      {!old && (
        <>
          <Label>{S.joinTitle[noun]}</Label>
          {error ? <><Notice>{reason(error, t)}</Notice><Button tone="line" label={S.tryAgain} onPress={retry} /></> : !plan ? <ActivityIndicator color={C.indigo} /> : (
            <Card>
              {rows.map((r, i) => {
                const joined = !draft.off.includes(r.key);
                const ja = rowJa(kind, q.level, r);
                return <Toggle key={r.key} first={!i} testID={`part-${i}`} title={[ja, kind === "jlpt" ? "" : meaning(ja, lang)].filter(Boolean).join("  ")} sub={!joined ? S.off : `${r.got < r.want ? fill(S.short, { a: r.got, b: r.want }) : fill(S.questions, { n: r.got })}${kind === "jlpt" && r.minutes ? `, ${fill(S.minutes, { n: r.minutes })}` : ""}`} on={joined} set={(v) => (v || on.length > 1) && put({ off: v ? draft.off.filter((k) => k !== r.key) : [...draft.off, r.key] })} />;
              })}
            </Card>
          )}
          {on.length === 1 && rows.length > 1 && <T size={14}>{t("Paling sedikit satu bagian harus ikut.", "At least one part must stay on.", "一つは必要です。")}</T>}
          {kind === "jft" && <T size={14}>{S.jftSplit}</T>}
        </>
      )}
      <Label>{S.source}</Label>
      <Card>
        <Choose first testID="source" title={S.source} sub={sourceNow === "old" ? S.autoOld : sourceNow === "pick" ? `${S.sources.pick}. ${draft.packages.length ? fill(S.nPackages, { n: draft.packages.length }) : S.pickedNone}` : S.sources[sourceNow]} value={sourceNow} list={[{ id: "auto", label: S.sources.auto }, { id: "next", label: S.sources.next }, { id: "pick", label: S.sources.pick }, { id: "old", label: S.autoOld, off: mine.length ? undefined : S.historyNone }]} set={(v) => { if (v === "old") return put({ resume: mine[0]?.id ?? "" }); put({ source: v as Rules["source"], resume: null }); if (v === "pick") setPicking(true); }} />
        {!old && draft.source === "pick" && <Row testID="packages" title={draft.packages.length ? S.change : S.sources.pick} sub={draft.packages.length ? fill(S.nPackages, { n: draft.packages.length }) : S.pickedNote} onPress={() => setPicking(true)} />}
      </Card>
      <T size={14}>{old ? S.resumeNote : draft.source === "next" ? (plan && !plan.packages.length ? S.nextNone : S.next) : draft.source === "auto" ? S.autoNote : S.pickedNote}</T>
      {old ? (
        <Card>{mine.slice(0, 20).map((x, i) => <Row key={x.id} first={!i} now={x.id === draft.resume} title={fill(S.setOf, { t: new Date(x.created_at).toLocaleString(lang, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) })} sub={`${fill(S.questions, { n: x.total })}. ${x.in_progress ? fill(S.setOpen, { a: x.answered, b: x.total }) : x.score === null ? S.setEnded : fill(S.setScore, { n: x.score, k: x.attempts })}`} end={x.id === draft.resume ? <Icon name="check" size={20} weight={2.8} /> : <View />} onPress={() => put({ resume: x.id })} />)}</Card>
      ) : (
        <>
          <Label>{S.focus}</Label>
          <Wrap list={FOCUSES.map((f) => ({ id: f, label: S.focuses[f] }))} on={draft.focus} set={(focus) => put({ focus })} testID="focus" />
          {draft.focus.length > 0 && plan?.matched != null && <T size={14}>{fill(S.matched, { n: plan.matched })}</T>}
          {sim ? <><Label>{S.length}</Label><Chips testID="length" list={(kind === "jft" ? (["full", "half"] as const) : (["full", "half", "mini"] as const)).map((x) => ({ id: x, label: S.lengths[x] }))} value={scale} set={setScale} /></> : <><Label>{S.count}</Label><Chips testID="amount" list={[...new Set([...COUNTS[kind as "class" | "quiz" | "prep"], count])].sort((a, b) => a - b).map((n) => ({ id: n, label: String(n) }))} value={count} set={setCount} /><Step value={count} min={5} max={100} by={5} set={setCount} label={fill(S.questions, { n: count })} less={S.less} more={S.more} /></>}
          <Label>{S.timeSound}</Label>
          <Card>
            <Choose first testID="time" title={S.time} sub={draft.time === "own" && draft.minutes ? fill(S.minutes, { n: draft.minutes }) : timeName[draft.time]} value={draft.time} list={times.map((x) => ({ id: x, label: timeName[x] }))} set={(v) => put({ time: v as Rules["time"], minutes: v === "own" ? draft.minutes || Math.max(5, Math.min(300, Math.round((plan?.pace_minutes ?? 20) / 5) * 5)) : draft.minutes })} />
            {(!plan || rows.some((r) => r.listening && !draft.off.includes(r.key))) && <Choose testID="audio" title={S.audio} sub={draft.audio === "once" ? S.audioOnce : S.audioFree} value={draft.audio} list={[{ id: "once", label: S.audioOnce }, { id: "free", label: S.audioFree }]} set={(v) => put({ audio: v as Rules["audio"] })} />}
          </Card>
          {draft.time === "own" && <Step value={draft.minutes} min={5} max={300} by={5} set={(minutes) => put({ minutes })} label={fill(S.minutes, { n: draft.minutes })} less={S.less} more={S.more} />}
          <Label>{S.aids}</Label>
          <Wrap list={AIDS.map((a) => ({ id: a, label: S.aid[a] }))} on={draft.aids} set={(aids) => put({ aids: aids as Aid[] })} testID="aid" />
          {draft.aids.length > 0 && !relaxed(kind) && <T size={14}>{S.aidsNote}</T>}
          <Label>{S.helpReveal}</Label>
          <Card>
            <Choose first testID="reveal" title={S.reveal} sub={draft.reveal === "part" && kind === "jlpt" ? S.revealPaper : S.reveals[draft.reveal]} value={draft.reveal} list={REVEALS.map((x) => ({ id: x, label: x === "part" && kind === "jlpt" ? S.revealPaper : S.reveals[x] }))} set={(v) => put({ reveal: v as Rules["reveal"] })} />
            <Toggle testID="keys" title={t("Pakai juga kunci saran AI", "Include AI-suggested keys", "AIの答えも使う")} sub={S.keysNote} on={draft.unverified} set={(unverified) => put({ unverified })} />
            {sim && <Toggle testID="ai" title={S.analysis} sub={draft.ai ? S.analysisOn : S.analysisOff} on={draft.ai} set={(ai) => put({ ai })} />}
          </Card>
        </>
      )}
      <Button testID="setup-reset" tone="line" disabled={sameRules(draft, baseRules(kind))} label={S.reset} onPress={() => setDraft(baseRules(kind))} />
      <Packages open={picking} close={() => setPicking(false)} body={body} picked={draft.packages} set={(packages) => put({ packages })} />
    </Page>
  );
}
function Wrap<V extends string>({ list, on, set, testID }: { list: { id: V; label: string }[]; on: V[]; set: (v: V[]) => void; testID: string }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {list.map((x) => {
        const yes = on.includes(x.id);
        return <Tap key={x.id} testID={`${testID}-${x.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: yes }} onPress={() => set(yes ? on.filter((y) => y !== x.id) : [...on, x.id])} style={{ minHeight: 44, borderRadius: 12, borderWidth: 1.5, borderColor: yes ? C.indigo : C.edge, backgroundColor: yes ? C.indigo : C.white, paddingHorizontal: 14, justifyContent: "center" }}><T bold size={14.5} color={yes ? C.white : C.ink}>{x.label}</T></Tap>;
      })}
    </View>
  );
}
function Step({ value, min, max, by, set, label, less, more }: { value: number; min: number; max: number; by: number; set: (n: number) => void; label: string; less: string; more: string }) {
  const key = (sign: string, name: string, to: number) => <Tap accessibilityLabel={name} disabled={to < min || to > max} onPress={() => set(to)} style={{ width: 52, height: 46, borderRadius: 12, borderWidth: 1.5, borderColor: C.edge, backgroundColor: C.white, alignItems: "center", justifyContent: "center", opacity: to < min || to > max ? 0.4 : 1 }}><T bold size={22}>{sign}</T></Tap>;
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>{key("−", less, value - by)}<T bold style={{ flex: 1, textAlign: "center" }}>{label}</T>{key("+", more, value + by)}</View>;
}
/** Paket soal bisa ratusan, jadi disaring dan dicari, bukan ditulis semuanya di halaman. */
function Packages({ open, close, body, picked, set }: { open: boolean; close: () => void; body: ReturnType<typeof setupBody>; picked: string[]; set: (ids: string[]) => void }) {
  const { lang, t } = useSay();
  const { setup: S } = textOf(lang);
  const got = usePackages(open ? body : null);
  const [find, setFind] = useState("");
  const [filter, setFilter] = useState(0);
  const list = useMemo(() => {
    const key = find.trim().toLowerCase();
    const ok = (p: Package) => [true, !p.answered, p.done, p.score !== null && p.score < 60][filter];
    return (got?.data?.packages ?? []).filter((p) => ok(p) && (!key || `${p.title} ${p.folder ?? ""}`.toLowerCase().includes(key)));
  }, [got, find, filter]);
  return (
    <Sheet open={open} close={close} title={S.sources.pick}>
      <TextInput accessibilityLabel={S.search} placeholder={S.searchPh} placeholderTextColor="#4b5563" value={find} onChangeText={setFind} autoCorrect={false} style={kit.field} />
      <Chips per={2} list={S.filters.map((label, id) => ({ id, label }))} value={filter} set={setFilter} />
      {got?.error ? <Notice>{reason(got.error, t)}</Notice> : !got ? <ActivityIndicator color={C.indigo} /> : (
        <FlatList nestedScrollEnabled style={{ maxHeight: 300, borderRadius: 18, borderWidth: 1, borderColor: C.soft, backgroundColor: C.white }} data={list} keyExtractor={(p) => p.id} ListEmptyComponent={<T style={{ padding: 16 }}>{S.noMatch}</T>} renderItem={({ item: p, index }) => {
          const yes = picked.includes(p.id);
          return <Row first={!index} now={yes} title={p.title} sub={[p.folder, fill(S.questions, { n: p.questions }), p.score !== null ? fill(S.scoreN, { n: p.score }) : p.answered ? fill(S.started, { a: p.answered, b: p.questions }) : S.untouched].filter(Boolean).join(", ")} end={yes ? <Icon name="check" size={20} weight={2.8} /> : <View />} onPress={() => set(yes ? picked.filter((x) => x !== p.id) : [...picked, p.id])} />;
        }} />
      )}
      <Button tone="indigo" label={picked.length ? `${S.close}, ${fill(S.nPackages, { n: picked.length })}` : S.close} onPress={close} />
    </Sheet>
  );
}
