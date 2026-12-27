"use client";

/**
 * Kartu kosakata di luar pertemuan yang sedang dibuka (perlu diulang, satu set, favorit), dibuka dari Flashcard di tab Latihan
 * (docs/114, docs/128). Nilainya masuk ke jadwal ulang yang sama (SM-2).
 */
import { useEffect, useRef, useState } from "react";
import { RotateCcw, Volume2 } from "lucide-react";
import { fill } from "@/components/course/jlpt-text";
import { Mean } from "@/components/kanji/meaning-lang";
import { VoiceSources } from "@/components/sources/voice-sources";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { useMeanings } from "@/lib/meanings";
import { SenseiVoice, serverVoiceStatus } from "@/lib/sensei-voice";
import { speakJa } from "@/lib/speech";
import { studySchema, wordListSchema, type VocabWord } from "@/lib/vocab-schemas";
import { gradeWord, isReviewTime, useVocabPacks } from "./vocab-class-data";
import { VOCAB_MASTER_TEXT } from "./vocab-master-text";
import "@/components/grammar/grammar-drills.css";

/** material = Paket Materi: kata dari highlight dan favorit, 50 kata per paket (docs/168). */
const SOURCES = ["material", "review", "set", "incorrect", "random", "favorite"] as const;
/** mine = semua kata yang disimpan siswa, dipakai Flashcard di kelas Reading (docs/115). */
export type CardSource = (typeof SOURCES)[number] | "mine";
/** Urutannya sama dengan T.grades: Lupa, Sulit, Ingat, Mudah. */
const GRADES = ["again", "hard", "good", "easy"] as const;

async function loadCards(source: CardSource, setId: string | null, level: number, packId: string | null): Promise<VocabWord[]> {
  if (source === "mine") return (await api("/vocab/my?limit=100", wordListSchema)).items;
  if (source === "favorite") return (await api("/vocab/my?bookmarked=true&limit=100", wordListSchema)).items;
  // Kata yang sudah waktunya diulang lebih dulu, lalu yang baru, lalu sisanya
  const rank = (w: VocabWord) => (w.srs?.due_at ? (isReviewTime(w) ? 0 : 2) : 1);
  if (source === "material") {
    if (!packId) return [];
    const { items } = await api(`/vocab/my?pack_id=${packId}&limit=100`, wordListSchema);
    return items.sort((a, b) => rank(a) - rank(b));
  }
  if (source === "set" && !setId) return [];
  const query = { review: "mode=due&limit=100", set: `mode=set&limit=100&set_id=${setId}`, incorrect: "mode=incorrect&limit=50", random: `mode=random&limit=20&level=${level}` }[source];
  const { items } = await api(`/vocab/study?${query}`, studySchema);
  if (source !== "set") return items;
  return [...items].sort((a, b) => rank(a) - rank(b));
}

/** Kata dibacakan suara server, atau suara perangkat kalau server sedang tidak bisa. */
function useWordVoice() {
  const voice = useRef<SenseiVoice | null>(null);
  useEffect(() => {
    void serverVoiceStatus();
    return () => voice.current?.stop();
  }, []);
  return async (text: string) => {
    const v = (voice.current ??= new SenseiVoice(() => undefined));
    v.unlock();
    if (!(await serverVoiceStatus()).available || (await v.speakServer([text])) === "failed") speakJa(text);
  };
}

/** listen = katanya didengar dulu, tulisannya baru tampil setelah kartu dibalik (kelas Choukai, docs/116). */
export function VocabCards({ setId, level, source: asked, sources = SOURCES, listen = false }: { setId: string | null; level: number; source: string | null; sources?: readonly CardSource[]; listen?: boolean }) {
  const { locale } = useI18n();
  const T = VOCAB_MASTER_TEXT[locale];
  const [source, setSource] = useState<CardSource>(sources.find((x) => x === asked) ?? (sources.includes("set") ? "set" : sources[0]));
  const [reload, setReload] = useState(0);
  const loadedPacks = useVocabPacks(source === "material");
  const packs = loadedPacks?.data ?? [];
  const [chosen, setChosen] = useState<string | null>(null);
  const packId = packs.find((p) => p.id === chosen)?.id ?? packs.find((p) => p.remembered < p.total)?.id ?? packs[0]?.id ?? null;
  // Paket yang sedang dibuka ditahan, supaya tidak pindah sendiri setelah kata terakhirnya diingat
  if (packId && packId !== chosen) setChosen(packId);
  const waiting = source === "material" && !loadedPacks;
  const key = `${source}|${source === "set" ? setId : source === "material" ? packId : ""}|${source === "random" ? level : ""}|${reload}`;
  // Kartunya disimpan sekali per sesi, supaya urutannya tidak berubah setiap kali satu kartu dinilai.
  const [deck, setDeck] = useState<{ key: string; items: VocabWord[]; failed: boolean } | null>(null);
  const [at, setAt] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const say = useWordVoice();
  const [saving, setSaving] = useState<"busy" | "failed" | null>(null);
  useEffect(() => {
    if (waiting) return;
    let alive = true;
    const show = (items: VocabWord[], failed: boolean) => {
      if (!alive) return;
      setDeck({ key, items, failed });
      setAt(0);
      setFlipped(false);
      setSaving(null);
    };
    loadCards(source, setId, level, packId).then(
      (items) => show(items, false),
      () => show([], true),
    );
    return () => {
      alive = false;
    };
  }, [key, source, setId, level, packId, waiting]);
  const ready = !waiting && deck?.key === key ? deck : null;
  const w = ready?.items[at] ?? null;
  const example = w?.example;
  const M = useMeanings();
  const translation = example && M.example(example);

  async function grade(g: (typeof GRADES)[number]) {
    if (!w) return;
    setSaving("busy");
    try {
      await gradeWord(w, g);
      setSaving(null);
      setAt(at + 1);
      setFlipped(false);
    } catch {
      setSaving("failed");
    }
  }

  return (
    <div className="gd" data-testid="vocabulary-cards">
      <div className="dk-roadmap-levels" role="group" aria-label={T.cardSource}>
        {sources.map((x) => (
          <button key={x} type="button" aria-pressed={source === x} className={`dk-level is-sm${source === x ? " is-on" : ""}`} onClick={() => setSource(x)} data-testid={`vocabulary-cards-${x}`}>
            {T.sources[x]}
          </button>
        ))}
      </div>
      {source === "material" && packs.length > 0 && (
        <div className="dk-roadmap-levels gd-packs mnb-scroll" role="group" aria-label={T.sources.material} data-testid="vocabulary-packs">
          {packs.map((p) => (
            <button key={p.id} type="button" aria-pressed={p.id === packId} className={`dk-level is-sm${p.id === packId ? " is-on" : ""}`} onClick={() => setChosen(p.id)}>
              {p.name} <span>{p.remembered}/{p.total}</span>
            </button>
          ))}
        </div>
      )}
      {!ready ? (
        <div className="dk-skeleton h-48" />
      ) : w ? (
        <>
          <p className="dk-muted">
            {fill(T.cardOf, { n: at + 1, total: ready.items.length })}. {listen ? T.cardListen : T.cardAsk}
          </p>
          {listen && (
            <div className="mcl-actions">
              <button type="button" className="mcl-outline-btn" onClick={() => void say(w.term)} data-testid="vocabulary-card-listen">
                <Volume2 className="size-4" aria-hidden /> {T.listen}
              </button>
              <VoiceSources newTab />
            </div>
          )}
          <button type="button" className="gd-card" aria-pressed={flipped} onClick={() => setFlipped(!flipped)} data-testid="vocabulary-flashcard">
            {(flipped || !listen) && (
              <span className="gd-card__pattern" lang="ja">
                {w.term}
              </span>
            )}
            {flipped ? (
              <>
                <span lang="ja">{w.reading}</span>
                <b>
                  <Mean m={M.word(w)} />
                </b>
                {example && <span lang="ja">{example.ja}</span>}
                {translation?.text && (
                  <span>
                    <Mean m={translation} />
                  </span>
                )}
              </>
            ) : (
              <span>{T.cardFlip}</span>
            )}
          </button>
          {flipped && (
            <div className="gd-grades">
              {GRADES.map((g, i) => (
                <button key={g} type="button" className="mcl-outline-btn" disabled={saving === "busy"} onClick={() => void grade(g)} data-testid={`vocabulary-grade-${g}`}>
                  {T.grades[i]}
                </button>
              ))}
            </div>
          )}
          {saving === "failed" && (
            <p className="mcl-note" role="alert">
              {T.saveFailed}
            </p>
          )}
        </>
      ) : (
        <div className="gd-result" role="status" data-testid="vocabulary-cards-end">
          <b>{ready.failed || loadedPacks?.error ? T.failed : ready.items.length ? fill(T.cardsDone, { n: ready.items.length }) : T.cardsNone[source]}</b>
          {(ready.failed || ready.items.length > 0) && (
            <button type="button" className="mcl-outline-btn" onClick={() => setReload(reload + 1)}>
              <RotateCcw className="size-4" aria-hidden /> {T.cardsAgain}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
