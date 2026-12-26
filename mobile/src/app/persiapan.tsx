import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { classJa, fill, meaning, textOf, type Cat } from "@/exam/model";
import { atomAlone } from "@/exam/notes";
import { catsOf, examCount, minutesOf, mixOf, paceOf, query, READY, SCOPES, sheetOf, tally, type Misses, type Overview, type Scope } from "@/exam/prep";
import { Reasons } from "@/exam/reasons";
import { Ja, stemTokens } from "@/exam/question";
import { quickOf, roomOf, saveRules, ticketAtom, useRules, useRun, type Place } from "@/exam/run";
import { api, reason, useLoad } from "@/lib/api";
import { useAtom } from "@/lib/atom";
import { useSay } from "@/lib/i18n";
import { Bar, Card, Chips, Label, Sign } from "@/ui/kit";
import { Page } from "@/ui/page";
import { Button, Icon, Notice, Sources, T, Tap } from "@/ui/parts";
import { Toggle } from "@/ui/sheet";
import { C } from "@/ui/theme";

/** Persiapan ujian: semua soal per bentuk soal, analisis, dan pembahasan yang salah. Dikerjakan di Ruang Belajar. */
export default function Prep() {
  const { lang, t } = useSay();
  const { prep: P, setup: S } = textOf(lang);
  const ticket = useAtom(ticketAtom);
  const quick = quickOf({ ...ticket, act: "prep" });
  const at: Place = { exam: quick.exam, level: quick.level, cat: quick.exam === "jft" ? (quick.cat ?? "vocabulary") : quick.cat };
  const jft = at.exam === "jft";
  const cls = jft ? S.jftCls : S.cls;
  const cats: (Cat | "all")[] = jft ? ["vocabulary", "grammar", "listening", "reading"] : ["kanji", "vocabulary", "grammar", "reading", "listening", "all"];
  const { data, error, reload } = useLoad<Overview>(`/practice/prep?${query(at)}`);
  const misses = useLoad<Misses>(`/practice/prep/misses?${[query(at), ...catsOf(at).map((c) => `category=${c}`), "limit=3"].join("&")}`);
  const again = misses.reload;
  const [seen, setSeen] = useState(true);
  useFocusEffect(useCallback(() => { setSeen(true); reload(); again(); return () => setSeen(false); }, [reload, again]));
  const [scope, setScope] = useState<Scope>("all");
  const [amount, setAmount] = useState(10);
  const [only, setOnly] = useState<string | null>(null);
  const alone = useAtom(atomAlone);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<unknown>(null);
  useEffect(() => setOnly(null), [at.exam, at.level, at.cat]);
  const { rules, custom } = useRules("prep", quick);
  const run = useRun("prep", quick, rules, seen && custom);
  const rows = sheetOf(at, data);
  const full = Math.min(200, examCount(rows));
  const { mix, count, max } = mixOf(rows, scope, only, amount);
  const all = tally(rows.flatMap((r) => r.mondai));
  const name = at.cat ? cls[at.cat] : P.all;
  const go = async (key: string, body: object) => {
    setBusy(key);
    setFailed(null);
    try {
      const r = await api<{ session_id: string }>("/practice/prep/session", { method: "POST", body: { exam: at.exam, level: jft ? 5 : at.level, ...body } });
      router.push(roomOf("study", r.session_id, at));
    } catch (e) {
      setFailed(e);
    } finally {
      setBusy(null);
    }
  };
  const start = () => (custom ? void run.start() : void go("start", { scope: scope === "weak" ? "all" : scope, take: mix.flatMap((x) => x.take) }));
  const why = max ? null : only || scope === "all" ? P.noFit : scope === "weak" ? P.noWeak : scope === "again" ? P.noAgain : P.noFresh;
  const a = catsOf(at).map((c) => data?.analysis[c]);
  const picks = at.cat ? a.flatMap((x) => x?.picks ?? []).sort((x, y) => y.wrong - x.wrong).slice(0, 3) : [];
  const times = at.cat === "reading" ? a.flatMap((x) => x?.times ?? []) : [];
  const bars = at.cat === "reading" || at.cat === "listening" ? [] : a.flatMap((x) => x?.bars ?? []).slice(0, 6);
  const heard = at.cat === "listening" ? a.flatMap((x) => x?.heard ?? []) : [];
  const asks = P.ask as Record<string, string[] | undefined>;
  const traps = P.trap as Record<string, string | undefined>;
  return (
    <Page title={t("Persiapan ujian", "Exam preparation", "試験の準備")} about={`${jft ? "JFT" : `JLPT N${at.level}`}, ${name}`} foot={
      <Button testID="prep-start" busy={busy === "start" || run.busy} disabled={custom ? !run.ready : !count} label={custom ? (run.old && run.chosen?.in_progress ? S.goResume : fill(P.start, { n: run.old ? (run.chosen?.total ?? 0) : run.total })) : count ? fill(P.start, { n: count }) : P.noFit} onPress={start} />
    }>
      <Chips testID="prep-cat" per={jft ? 2 : 3} list={cats.map((c) => ({ id: c, label: c === "all" ? P.all : cls[c] }))} value={at.cat ?? "all"} set={(c) => ticketAtom.set((x) => ({ ...x, cat: c === "all" ? null : c }))} />
      {(!!failed || !!run.startError) && <Notice>{reason(failed ?? run.startError, t)}</Notice>}
      <Card style={{ backgroundColor: C.now, borderColor: "#ecd48c" }}>
        <View style={{ padding: 14, paddingBottom: 6 }}><T jp size={18}>{t("Boleh dibantu", "Help is allowed", "ヒントを使えます")}</T><T size={14.5}>{alone ? P.aloneNote : P.helpNote}</T></View>
        <Toggle testID="prep-alone" title={P.alone} sub={t("Bantuan terbuka setelah menjawab", "Help opens after you answer", "答えた後にヒントが開きます")} on={alone} set={(v) => atomAlone.set(v)} />
      </Card>
      {error && !data ? <><Notice>{reason(error, t)}</Notice><Button tone="line" label={P.retry} onPress={reload} /></> : !data ? <ActivityIndicator color={C.indigo} /> : (
        <>
          <T>{all.total ? fill(at.cat ? P.sheetBody : P.sheetBodyAll, { n: all.total }) : fill(P.emptySheet, { x: name })}</T>
          <Card>
            {rows.map((r, i) => {
              const c = tally(r.mondai);
              const on = only === r.key;
              return (
                <Tap key={r.key} testID={`mondai-${i}`} disabled={!c.total || custom} accessibilityState={{ selected: on }} onPress={() => setOnly(on ? null : r.key)} style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 6, borderTopWidth: i ? 1 : 0, borderColor: "#e8eaf1", backgroundColor: on ? C.exam : C.white }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <View style={{ flex: 1 }}><T jp size={17}>{r.ja || classJa[r.cat]}</T><T size={14}>{r.ja ? meaning(r.ja, lang) || (P.mondai as Record<string, string>)[r.ja] : cls[r.cat]}</T></View>
                    {on && <Icon name="check" size={19} weight={2.8} />}
                    <T bold size={14.5}>{c.total ? fill(P.n, { n: c.total }) : P.rowNone}</T>
                  </View>
                  {c.total > 0 && <><View accessible accessibilityLabel={`${c.alone} ${P.states.alone}, ${c.helped} ${P.states.helped}, ${c.again} ${P.states.again}`} style={{ flexDirection: "row", height: 8, borderRadius: 4, overflow: "hidden", backgroundColor: C.soft }}>{([["alone", "#1f7a4d"], ["helped", "#8fd0ab"], ["again", C.yellow]] as const).map(([k, color]) => <View key={k} style={{ width: `${(c[k] / c.total) * 100}%`, backgroundColor: color }} />)}</View><T size={13.5}>{c.pct === null ? P.untried : `${c.pct}% ${P.right}`}</T></>}
                </Tap>
              );
            })}
          </Card>
          {all.done > 0 && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>{([["alone", "#1f7a4d"], ["helped", "#8fd0ab"], ["again", C.yellow], ["fresh", C.soft]] as const).map(([k, color]) => <View key={k} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><View style={{ width: 13, height: 13, borderRadius: 4, backgroundColor: color, borderWidth: 1, borderColor: "#00000022" }} /><T size={13.5}>{P.states[k]}</T></View>)}</View>}
          <Label>{P.setup}</Label>
          {custom ? (
            <Card style={{ padding: 16, gap: 10 }}>
              <T jp size={17}>{S.mine}</T>
              <T>{run.old ? (run.chosen ? fill(S.setOpen, { a: run.chosen.answered, b: run.chosen.total }) : S.setGone) : run.plan ? fill(S.questions, { n: run.total }) : "…"}</T>
              <Button testID="prep-tune" tone="line" label={S.editMine} onPress={() => router.push("/atur")} />
              <Button tone="line" label={S.quickMode} onPress={() => saveRules("prep", quick, null)} />
            </Card>
          ) : (
            <>
              {!only && <Chips testID="scope" per={2} list={SCOPES.map((x) => ({ id: x, label: x === "all" && !at.cat ? P.scopesAll : P.scopes[x] }))} value={scope} set={setScope} />}
              <Chips testID="want" list={[...new Set([10, 20, full])].filter(Boolean).map((n) => ({ id: n, label: n === full ? t(`Ujian, ${n}`, `Exam, ${n}`, `本番 ${n}`) : fill(P.n, { n }) }))} value={amount} set={setAmount} />
              <T size={14.5}>{count ? [count < amount ? fill(P.onlyN, { n: max }) : "", fill(P.about, { n: minutesOf(at, mix) })].filter(Boolean).join(" ") : why}</T>
              <Tap testID="prep-tune" onPress={() => { ticketAtom.set((x) => ({ ...x, act: "prep" })); router.push("/atur"); }} style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 }}><Icon name="tune" size={19} /><T bold size={15.5} style={{ textDecorationLine: "underline" }}>{t("Atur lebih rinci", "More options", "細かく設定する")}</T></Tap>
            </>
          )}
          <Label>{t("Analisis", "Analysis", "分析")}</Label>
          {!all.done ? <T>{t("Belum ada analisis. Kerjakan beberapa soal dulu, lalu bagian yang lemah terlihat di sini.", "No analysis yet. Answer a few questions and your weak spots show up here.", "まだ分析はありません。問題を解くと、苦手なところがここに出ます。")}</T> : (
            <Card style={{ padding: 16, gap: 12 }}>
              <T jp size={17}>{P.heads[at.cat ?? "all"].title}</T>
              {times.length > 0 ? times.map((x) => <Line key={x.mondai} name={x.mondai} end={t(`${Math.round(x.seconds)} detik`, `${Math.round(x.seconds)} s`, `${Math.round(x.seconds)}秒`)} value={Math.min(1, x.seconds / (paceOf(at, "reading") * 2))} />) : heard.length > 0 ? heard.map((h) => { const n = h.once + h.twice + h.script + h.wrong; return <Line key={h.mondai} name={h.mondai} end={`${P.heard.once} ${h.once}/${n}`} value={n ? h.once / n : 0} />; }) : bars.length > 1 ? bars.map((b) => <Line key={b.key} name={(P.bar as Record<string, string>)[b.key] ?? b.key} end={`${b.right}/${b.total}`} value={b.right / b.total} />) : rows.map((r) => ({ r, c: tally(r.mondai) })).filter((x) => x.c.done).map(({ r, c }) => <Line key={r.key} name={r.ja || cls[r.cat]} end={`${c.alone + c.helped}/${c.done}`} value={(c.alone + c.helped) / c.done} />)}
              {times.length > 0 && <T size={14}>{t(`Jatah di ujian sekitar ${paceOf(at, "reading")} detik per soal.`, `The exam allows about ${paceOf(at, "reading")} seconds per question.`, `本番は1問約${paceOf(at, "reading")}秒です。`)}</T>}
            </Card>
          )}
          {picks.length > 0 && <><Label>{P.heads[at.cat ?? "all"].picks}</Label><Card>{picks.map((p, i) => <View key={`${p.key}${p.other}`} style={{ padding: 16, gap: 6, borderTopWidth: i ? 1 : 0, borderColor: "#e8eaf1" }}><T jp size={18}>{p.other ? `${p.key} ⇄ ${p.other}` : (asks[p.key]?.[0] ?? p.key)}</T>{(p.note ?? asks[p.key]?.[1] ?? (p.kind && traps[p.kind])) ? <T size={14.5}>{p.note ?? asks[p.key]?.[1] ?? traps[p.kind!]}</T> : null}<T bold size={14.5}>{fill(P.wrongOf, { a: p.wrong, b: p.total })}</T>{p.ids.length > 0 && <Button tone="line" busy={busy === p.key} label={fill(P.drillN, { n: p.ids.length })} onPress={() => void go(p.key, { question_ids: p.ids })} />}</View>)}</Card></>}
          <Label>{P.missTitle}</Label>
          {!misses.data ? (misses.error ? <T>{P.missFailed}</T> : <ActivityIndicator color={C.indigo} />) : !misses.data.items.length ? <T>{P.missNone}</T> : misses.data.items.map((x) => (
            <Card key={x.question_id} style={{ padding: 16, gap: 9 }}>
              <T size={14}>{misses.data!.mondai[x.question_id] ?? ""}</T>
              <Ja text={x.stem_ja || x.prompt_ja || ""} tokens={stemTokens(x)} size={19} target={x.target_text} />
              <Reasons item={x} />
              <Button tone="line" busy={busy === x.question_id} label={P.redo} onPress={() => void go(x.question_id, { question_ids: [x.question_id] })} />
            </Card>
          ))}
          {(misses.data?.total ?? 0) > 3 && <Button tone="indigo" busy={busy === "again"} label={t(`Ulangi soal yang salah, ${misses.data!.total} soal`, `Retry ${misses.data!.total} missed questions`, `まちがえた${misses.data!.total}問をもう一度`)} onPress={() => { const m = mixOf(rows, "again", null, 20); void go("again", { scope: "again", take: m.mix.flatMap((y) => y.take) }); }} />}
          <Label>{jft ? P.readyTitleJft : P.readyTitle}</Label>
          <Card style={{ padding: 16, gap: 9 }}>
            <Bar value={all.total ? all.alone / all.total : 0} />
            <T bold>{fill(P.readyAt, { a: all.alone, b: all.total, p: all.total ? Math.round((all.alone / all.total) * 100) : 0 })}</T>
            <T size={14.5}>{`${P.suggested}. ${P.readyBody}`}</T>
            <Button testID="prep-exam" tone={all.total && all.alone / all.total >= READY ? "red" : "line"} label={jft ? P.tryJft : fill(P.tryClass, { x: name })} onPress={() => { ticketAtom.set((x) => ({ ...x, act: jft ? "sim" : "class" })); router.navigate("/exam"); }} />
          </Card>
          <Sign style={{ gap: 6 }}>
            <T jp size={18}>{P.boardTitle}</T><T size={15}>{P.boardBody}</T>
            <Button tone="yellow" label={P.boardOpen} onPress={() => router.push({ pathname: "/depan/[line]", params: { line: at.cat === "listening" ? "choukai" : (at.cat ?? "kanji") } })} />
          </Sign>
          <Sources kind="all" />
        </>
      )}
    </Page>
  );
}
const Line = ({ name, end, value }: { name: string; end: string; value: number }) => <View style={{ gap: 5 }}><View style={{ flexDirection: "row", gap: 10 }}><T jp size={15.5} style={{ flex: 1 }}>{name}</T><T bold size={14.5}>{end}</T></View><Bar value={value} /></View>;
