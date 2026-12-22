"use client";

/**
 * Pemutar video pembahasan マナビ先生 (user 2026-12-22, docs/60). Fitur TETAP dan sama di semua Kelas Virtual.
 *
 * Bukan file video: naskah yang sudah disetujui diputar langsung di browser, sehingga siswa bebas memilih bahasa
 * pengantar (Indonesia, 日本語, English), tanpa token AI. Mode penjelasan hanya diatur guru/admin di Add Material.
 * Figur マナビ先生 berdiri diam di kanan papan, hanya mulutnya yang mengikuti suara (docs/64).
 * Suara: satu file audio per adegan dari server (docs/61): Jepang = VOICEVOX, Indonesia/Inggris = Supertonic 3. Adegan
 * berikutnya diunduh lebih awal. Suara browser hanya cadangan, dan bila itu pun tidak ada teks tetap berjalan.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Captions, CaptionsOff, Loader2, Lock, Maximize2, Minimize2, MonitorPlay, Pause, Play, RotateCcw, SkipBack, SkipForward, Volume2, VolumeX } from "lucide-react";
import { z } from "zod";
import { ExplainerBoard, Ruby } from "@/components/class/explainer-board";
import { ExplainerVideoPlayer } from "@/components/class/explainer-video-player";
import { SenseiPresenter } from "@/components/class/sensei-presenter";
import { api } from "@/lib/api";
import { EXPLAIN_LANGS, clock, estimateSeconds, explainerListSchema, isFixedScene, sceneAudioUrl, sceneLang, speechParts, type ExplainLang, type ExplainMode, type Explainer, type ExplainTarget } from "@/lib/explainers";
import { explainerVideoListSchema, type ExplainerVideo } from "@/lib/explainer-videos";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import type { SenseiVoice, ServerVoice } from "@/lib/sensei-voice";
import { speechSupported } from "@/lib/speech";

const k = (key: string) => key as I18nKey;
const PREF_KEY = "manabi.explainer.pref";
const SPEEDS = [0.8, 1, 1.2];
/** Jarak pengecekan narasi baru. Hanya penanda versi yang dibaca, naskah diunduh bila versinya berubah. */
const CHECK_MS = 8000;
const versionSchema = z.object({ version: z.string() });

/** video = video avatar yang diunggah guru (docs/65), voice = papan dengan suara server. */
type View = "video" | "voice";
type Pref = { lang: ExplainLang; speed: number; cc: boolean; view: View };

function readPref(): Partial<Pref> {
  try {
    return JSON.parse(window.localStorage.getItem(PREF_KEY) ?? "{}") as Partial<Pref>;
  } catch {
    return {};
  }
}

function savePref(p: Partial<Pref>) {
  try {
    window.localStorage.setItem(PREF_KEY, JSON.stringify({ ...readPref(), ...p }));
  } catch {
    /* abaikan */
  }
}

/** Suara perangkat untuk bahasa itu. Daftar suara browser sering baru terisi setelah event voiceschanged. */
function useDeviceVoice(prefix: string) {
  const [has, setHas] = useState<boolean | null>(null);
  useEffect(() => {
    if (!speechSupported()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- dukungan suara hanya bisa dibaca di browser
      setHas(false);
      return;
    }
    const synth = window.speechSynthesis;
    const read = () => setHas(synth.getVoices().some((v) => v.lang.toLowerCase().startsWith(prefix)));
    read();
    synth.addEventListener?.("voiceschanged", read);
    return () => synth.removeEventListener?.("voiceschanged", read);
  }, [prefix]);
  return has;
}

export type PlayerVoice = {
  voiceRef: RefObject<SenseiVoice | null>;
  /** Figur マナビ先生 di papan. --mouth ditulis pemilik suara ke elemen ini. */
  figureRef: RefObject<HTMLSpanElement | null>;
  serverReady: boolean;
  /** Bahasa yang dibacakan suara server. */
  languages: string[];
  voice: ServerVoice;
  credit: string | null;
  multiCredit: string | null;
  onSpeaking: (on: boolean) => void;
  /** Diisi pemutar video: dipanggil ruang kelas saat suara lain mulai (docs/65). */
  interruptRef?: RefObject<(() => void) | null>;
};

/** Tab "Pembahasan" di ruang kelas: memuat naskah approved untuk materi yang sedang dibuka. */
export function ExplainerPanel({ target, sound, full, onFull }: { target: ExplainTarget | null; sound: PlayerVoice; full?: boolean; onFull?: () => void }) {
  const { t } = useI18n();
  const query = (target?.keys ?? []).map((x) => `key=${encodeURIComponent(x)}`).join("&");
  const [data, setData] = useState<{ query: string; list: Explainer[] | null; videos: ExplainerVideo[] } | null>(null);
  const locked = !!target?.locked;
  useEffect(() => {
    if (!query || locked) return;
    let alive = true;
    let seen: string | null = null;
    let busy = false;
    const version = () => api(`/study/explainers/version?${query}`, versionSchema).then((v) => v.version);
    const load = () =>
      Promise.all([api(`/study/explainers?${query}`, explainerListSchema), api(`/study/explainers/videos?${query}`, explainerVideoListSchema)]).then(
        ([list, videos]) => alive && setData({ query, list, videos }),
      );
    // Versi dibaca sebelum naskah: perubahan di antaranya tetap terdeteksi pada pengecekan berikutnya
    void version()
      .then((v) => (seen = v))
      .catch(() => undefined)
      .then(load)
      .catch(() => alive && setData({ query, list: null, videos: [] }));
    // Narasi yang disimpan atau disetujui admin langsung muncul tanpa memuat ulang halaman
    const check = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const v = await version();
        if (alive && v !== seen) {
          await load();
          seen = v;
        }
      } catch {
        /* jaringan putus: naskah yang ada tetap diputar */
      } finally {
        busy = false;
      }
    };
    const id = window.setInterval(check, CHECK_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      alive = false;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, [query, locked]);

  const message = (title: string, note: string, Icon = MonitorPlay) => (
    <div className="avr-empty" data-testid="explainer-empty">
      <Icon className="size-8" aria-hidden />
      <b>{title}</b>
      <p>{note}</p>
    </div>
  );
  if (locked) return message(t(k("explainer.lockedTitle")), t(k("explainer.lockedNote")), Lock);
  if (!query) return message(t(k("explainer.emptyTitle")), t(k("explainer.emptyNote")));
  if (data?.query !== query) return <p className="avr-empty">{t(k("explainer.loading"))}</p>;
  if (!data.list) return message(t(k("explainer.failedTitle")), t(k("explainer.failedNote")));
  const { list, videos } = data;
  // Kunci materi pertama yang punya naskah atau video
  const key = target!.keys.find((x) => list.some((s) => s.key === x) || videos.some((v) => v.key === x));
  if (!key) return message(t(k("explainer.emptyTitle")), t(k("explainer.emptyNote")));
  return <ExplainerStage key={key} scripts={list.filter((x) => x.key === key)} videos={videos.filter((x) => x.key === key)} sound={sound} full={full} onFull={onFull} />;
}

/** Video avatar dan papan bersuara untuk materi yang sama. Pilihan tampilan hanya muncul bila keduanya ada. */
function ExplainerStage({ scripts, videos, sound, full, onFull }: { scripts: Explainer[]; videos: ExplainerVideo[]; sound: PlayerVoice; full?: boolean; onFull?: () => void }) {
  const { t } = useI18n();
  const [pref, setPref] = useState(readPref);
  const update = (p: Partial<Pref>) => {
    savePref(p);
    setPref((x) => ({ ...x, ...p }));
  };
  const video = videos.find((v) => v.lang === pref.lang) ?? videos[0];
  const view: View = !video ? "voice" : !scripts.length ? "video" : (pref.view ?? "video");
  const viewPick = video && scripts.length > 0 && (
    <div className="exp-pick">
      <span id="exp-view">{t(k("explainer.video.view"))}</span>
      <div className="avc-seg" role="tablist" aria-labelledby="exp-view">
        {(["video", "voice"] as const).map((v) => (
          <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => update({ view: v })} data-testid={`explainer-view-${v}`}>
            {t(k(`explainer.video.${v === "video" ? "asVideo" : "asVoice"}`))}
          </button>
        ))}
      </div>
    </div>
  );
  if (view === "voice") return <ExplainerPlayer scripts={scripts} sound={sound} picks={viewPick} full={full} onFull={onFull} />;
  return (
    <ExplainerVideoPlayer
      key={video.id}
      video={video}
      sound={sound}
      prefs={pref}
      onPrefs={savePref}
      full={full}
      onFull={onFull}
      picks={
        <>
          <div className="exp-pick">
            <span id="exp-vlang">{t(k("explainer.lang"))}</span>
            <div className="avc-seg" role="tablist" aria-labelledby="exp-vlang">
              {EXPLAIN_LANGS.map((l) => {
                const has = videos.some((v) => v.lang === l.id);
                return (
                  <button
                    key={l.id}
                    type="button"
                    role="tab"
                    aria-selected={video.lang === l.id}
                    disabled={!has && !scripts.length}
                    // Bahasa tanpa video tetap bisa dipilih: dijelaskan papan bersuara
                    onClick={() => update(has ? { lang: l.id } : { lang: l.id, view: "voice" })}
                    data-testid={`explainer-lang-${l.id}`}
                  >
                    {l.label}
                  </button>
                );
              })}
            </div>
          </div>
          {viewPick}
        </>
      }
    />
  );
}

export function ExplainerPlayer({ scripts, sound, draft = false, picks, full, onFull }: { scripts: Explainer[]; sound: PlayerVoice; /** Pilihan tambahan di samping pilihan bahasa. */ picks?: ReactNode; /** Pratinjau admin: naskah belum tentu disetujui. */ draft?: boolean; full?: boolean; onFull?: () => void }) {
  const { t, locale } = useI18n();
  const { voiceRef, figureRef, serverReady, languages, voice, credit, multiCredit, onSpeaking } = sound;
  const [lang, setLang] = useState<ExplainLang>(locale === "ja" || locale === "en" ? locale : "id");
  const [speed, setSpeed] = useState(1);
  const [cc, setCc] = useState(true);
  const [mute, setMute] = useState(false);
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(1);
  /** Papan menampilkan isi penuh, tetapi adegannya belum diputar: garis play tetap di awal adegan. */
  const [atStart, setAtStart] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [ended, setEnded] = useState(false);
  const [waiting, setWaiting] = useState(false);
  /**
   * Mode ditentukan guru/admin di Add Material, siswa tidak memilih (user 2026-12-22, docs/64). Backend mengirim naskah
   * yang terakhir disetujui atau disimpan paling depan. Naskah yang sedang diputar tidak diganti di tengah jalan.
   */
  const [mode, setMode] = useState<ExplainMode>(scripts[0].mode);
  if (!playing && mode !== scripts[0].mode) {
    setMode(scripts[0].mode);
    setIndex(0);
    setProgress(1);
    setAtStart(true);
    setEnded(false);
  }
  /** Suara yang benar-benar terdengar terakhir kali. null = belum diputar. */
  const [heard, setHeard] = useState<"server" | "device" | "none" | null>(null);
  const run = useRef(0);
  /** Titik jeda: melanjutkan dari detik yang sama, bukan dari awal adegan. */
  const paused = useRef<{ url: string; at: number } | null>(null);
  const script = scripts.find((x) => x.mode === mode) ?? scripts[0];
  const scene = script.scenes[Math.min(index, script.scenes.length - 1)];
  /** Naskah terbaru untuk putaran yang sedang berjalan: adegan berikutnya memakai narasi yang baru disimpan. */
  const latest = useRef(scripts);
  const speechLang = EXPLAIN_LANGS.find((x) => x.id === lang)!.speech;
  const device = useDeviceVoice(lang);

  useEffect(() => {
    const p = readPref();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preferensi siswa dibaca setelah hydration
    if (p.lang && EXPLAIN_LANGS.some((x) => x.id === p.lang)) setLang(p.lang);
    if (p.speed && SPEEDS.includes(p.speed)) setSpeed(p.speed);
    if (p.cc === false) setCc(false);
  }, []);

  const halt = useCallback(() => {
    run.current++;
    voiceRef.current?.stop();
    onSpeaking(false);
    setPlaying(false);
    setWaiting(false);
  }, [voiceRef, onSpeaking]);
  // Keluar dari tab = suara berhenti
  useEffect(() => {
    const counter = run;
    const ref = voiceRef;
    return () => {
      counter.current++;
      ref.current?.stop();
      onSpeaking(false);
    };
  }, [voiceRef, onSpeaking]);

  const play = async (from: number, o: { lang?: ExplainLang; script?: Explainer; speed?: number; mute?: boolean; at?: { url: string; at: number } | null } = {}) => {
    const l = o.lang ?? lang;
    let s = o.script ?? script;
    const rate = o.speed ?? speed;
    const quiet = o.mute ?? mute;
    const player = voiceRef.current;
    const my = ++run.current;
    const live = () => my === run.current;
    player?.stop();
    player?.unlock();
    setStarted(true);
    setEnded(false);
    setPlaying(true);
    const onServer = serverReady && languages.includes(l);
    const canDevice = (prefix: string) => speechSupported() && window.speechSynthesis.getVoices().some((v) => v.lang.toLowerCase().startsWith(prefix));
    /** Tanpa suara: teks tetap berjalan dengan tempo membaca. */
    const silent = (text: string) =>
      new Promise<void>((done) => window.setTimeout(done, Math.max(700, (text.length * (/[\u3040-\u9fff]/.test(text) ? 150 : 62)) / rate)));

    for (let i = from; ; i++) {
      s = latest.current.find((x) => x.mode === s.mode) ?? s;
      if (i >= s.scenes.length) break;
      const spokenLang = sceneLang(s.scenes[i], l);
      const speech = EXPLAIN_LANGS.find((x) => x.id === spokenLang)!.speech;
      setIndex(i);
      setProgress(0);
      setAtStart(false);
      let spoken = false;
      if (onServer && !quiet && player) {
        const url = sceneAudioUrl(s, i, l, voice);
        setWaiting(true);
        const result = await player.playFile(url, {
          speed: rate,
          from: i === from && o.at?.url === url ? o.at.at : 0,
          onStart: () => {
            if (!live()) return;
            setWaiting(false);
            setHeard("server");
            onSpeaking(true);
            const next = [i + 1, i + 2].filter((n) => n < s.scenes.length);
            void player.preloadFiles(next.map((n) => sceneAudioUrl(s, n, l, voice)));
          },
          onProgress: (v) => live() && setProgress(Math.min(0.98, v)),
        });
        if (!live()) return;
        setWaiting(false);
        // Dihentikan dari luar (mis. siswa memakai mikrofon atau tombol suara lain di ruang kelas)
        if (result === "stopped") return halt();
        spoken = result === "done";
      }
      if (!spoken) {
        const parts = speechParts(s.scenes[i].say[spokenLang], spokenLang);
        const total = parts.reduce((n, p) => n + p.text.length, 0) || 1;
        let said = 0;
        for (const p of parts) {
          if (!live()) return;
          setProgress(Math.min(0.98, (said + p.text.length * 0.5) / total));
          let result: "done" | "stopped" | "failed" = "failed";
          if (!quiet && player && canDevice(p.ja ? "ja" : spokenLang)) {
            onSpeaking(true);
            setHeard("device");
            result = await player.speakDevice(p.text, p.ja ? "ja-JP" : speech, rate);
          }
          if (!live()) return;
          if (result === "stopped") return halt();
          if (result === "failed") {
            onSpeaking(false);
            if (!quiet) setHeard("none");
            await silent(p.text);
            if (!live()) return;
          }
          said += p.text.length;
        }
      }
      setProgress(1);
      onSpeaking(false);
      await new Promise((done) => window.setTimeout(done, s.scenes[i].kind === "answer" ? 1100 : isFixedScene(s.scenes[i]) ? 900 : 600));
      if (!live()) return;
    }
    setPlaying(false);
    setEnded(true);
  };

  // Narasi berubah saat ditonton: papan dan teks ikut render ini, ucapan adegan yang sedang diputar diulang dengan isi baru
  const shown = useRef(script);
  useEffect(() => {
    const before = shown.current;
    latest.current = scripts;
    shown.current = script;
    if (before === script || before.mode !== script.mode) return;
    paused.current = null;
    const i = Math.min(index, script.scenes.length - 1);
    const spokenNow = (x: Explainer) => x.scenes[i]?.say[sceneLang(x.scenes[i], lang)];
    if (playing && spokenNow(before) !== spokenNow(script)) void play(i, { script });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hanya saat naskahnya berganti
  }, [scripts, script]);

  const pause = () => {
    paused.current = languages.includes(lang) ? { url: sceneAudioUrl(script, index, lang, voice), at: voiceRef.current?.position ?? 0 } : null;
    halt();
  };
  const go = (i: number) => {
    const next = Math.max(0, Math.min(script.scenes.length - 1, i));
    if (playing) return void play(next);
    halt();
    setIndex(next);
    setProgress(1);
    setAtStart(true);
    setEnded(false);
  };
  const pickLang = (l: ExplainLang) => {
    setLang(l);
    setHeard(null);
    savePref({ lang: l });
    if (playing) void play(index, { lang: l });
  };
  const fixed = isFixedScene(scene);
  const say = scene.say[lang];
  const langLabel = EXPLAIN_LANGS.find((x) => x.id === lang)!.label;
  const onServer = serverReady && languages.includes(lang);
  const source = heard ?? (onServer ? "server" : device === false ? "none" : "device");
  const voiceNote =
    source === "none"
      ? t(k("explainer.voiceNone"), { lang: langLabel })
      : source === "device" || !onServer
        ? t(k("explainer.voiceDevice"))
        : lang === "ja" || fixed
          ? t(k("explainer.voiceJa"), { credit: credit ?? "VOICEVOX" })
          : t(k("explainer.voiceMixed"), { credit: credit ?? "VOICEVOX", multi: multiCredit ?? "Supertonic 3" });
  const total = clock(estimateSeconds(script.scenes, lang) / speed);
  // Satu garis play: tiap adegan memakai bagian garis sesuai perkiraan lamanya
  const weights = script.scenes.map((s) => Math.max(1, estimateSeconds([s], lang)));
  const sum = weights.reduce((a, b) => a + b, 0);
  const starts = weights.map((_, i) => weights.slice(0, i).reduce((a, b) => a + b, 0) / sum);
  const at = ended ? 1 : starts[index] + (atStart ? 0 : (progress * weights[index]) / sum);

  return (
    <section className="exp" aria-label={t(k("explainer.tab"))} data-testid="explainer-player" data-playing={playing} data-voice={heard ?? ""}>
      <div className="exp-picks">
        <div className="exp-pick">
          <span id="exp-lang">{t(k("explainer.lang"))}</span>
          <div className="avc-seg" role="tablist" aria-labelledby="exp-lang">
            {EXPLAIN_LANGS.map((x) => (
              <button key={x.id} type="button" role="tab" aria-selected={lang === x.id} onClick={() => pickLang(x.id)} data-testid={`explainer-lang-${x.id}`}>
                {x.label}
              </button>
            ))}
          </div>
        </div>
        {picks}
      </div>

      <div className="exp-screen">
        <ExplainerBoard key={`${script.id}-${index}`} source={script.source} scene={scene} lang={lang} progress={progress} />
        <SenseiPresenter ref={figureRef} />
        {!started && (
          <button type="button" className="exp-start" onClick={() => void play(index)} aria-label={t(k("explainer.play"))} data-testid="explainer-start">
            <Play className="size-8" aria-hidden />
          </button>
        )}
        {waiting && (
          <p className="exp-wait" role="status" data-testid="explainer-waiting">
            <Loader2 className="size-4 animate-spin" aria-hidden /> {t(k("explainer.preparing"))}
          </p>
        )}
      </div>

      {cc && (
        <p className="exp-cc" lang={lang} aria-live="polite" data-testid="explainer-caption">
          {fixed && lang !== "ja" ? (
            <>
              <span className="exp-cc-ja" lang="ja">
                <Ruby tokens={scene.say_tokens} />
              </span>
              <span className="exp-cc-tr">{say}</span>
            </>
          ) : lang === "ja" && scene.say_tokens.length ? (
            <Ruby tokens={scene.say_tokens} />
          ) : (
            say
          )}
        </p>
      )}

      <div className="exp-bar">
        <button type="button" onClick={() => go(index - 1)} disabled={index === 0} aria-label={t(k("explainer.prev"))} data-testid="explainer-prev">
          <SkipBack className="size-5" aria-hidden />
        </button>
        <button
          type="button"
          className="is-main"
          onClick={() => (playing ? pause() : void play(ended ? 0 : index, { at: ended ? null : paused.current }))}
          aria-label={playing ? t(k("explainer.pause")) : ended ? t(k("explainer.replay")) : t(k("explainer.play"))}
          data-testid="explainer-play"
        >
          {playing ? <Pause className="size-5" aria-hidden /> : ended ? <RotateCcw className="size-5" aria-hidden /> : <Play className="size-5" aria-hidden />}
        </button>
        <button type="button" onClick={() => go(index + 1)} disabled={index >= script.scenes.length - 1} aria-label={t(k("explainer.next"))} data-testid="explainer-next">
          <SkipForward className="size-5" aria-hidden />
        </button>
        <div
          className="exp-track"
          role="slider"
          tabIndex={0}
          aria-label={t(k("explainer.scenes"))}
          aria-valuemin={1}
          aria-valuemax={script.scenes.length}
          aria-valuenow={index + 1}
          aria-valuetext={t(k("explainer.sceneN"), { n: index + 1 })}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const x = (e.clientX - r.left) / r.width;
            go(starts.findLastIndex((s) => s <= x));
          }}
          onKeyDown={(e) => {
            const to = { ArrowRight: index + 1, ArrowUp: index + 1, ArrowLeft: index - 1, ArrowDown: index - 1, Home: 0, End: script.scenes.length - 1 }[e.key];
            if (to === undefined) return;
            e.preventDefault();
            go(to);
          }}
          data-testid="explainer-track"
          data-scene={index + 1}
          data-at={at.toFixed(3)}
        >
          <i style={{ width: `${(at * 100).toFixed(2)}%` }} />
        </div>
        <span className="exp-count">
          {index + 1} / {script.scenes.length} <small title={t(k("explainer.length"))}>≈ {total}</small>
        </span>
        <button
          type="button"
          onClick={() => {
            setMute(!mute);
            if (playing) void play(index, { mute: !mute });
          }}
          aria-pressed={mute}
          aria-label={mute ? t(k("explainer.unmute")) : t(k("explainer.mute"))}
        >
          {mute ? <VolumeX className="size-5" aria-hidden /> : <Volume2 className="size-5" aria-hidden />}
        </button>
        <button
          type="button"
          onClick={() => {
            setCc(!cc);
            savePref({ cc: !cc });
          }}
          aria-pressed={cc}
          aria-label={t(k("explainer.captions"))}
          data-testid="explainer-cc"
        >
          {cc ? <Captions className="size-5" aria-hidden /> : <CaptionsOff className="size-5" aria-hidden />}
        </button>
        <select
          value={speed}
          aria-label={t(k("explainer.speed"))}
          onChange={(e) => {
            const v = Number(e.target.value);
            setSpeed(v);
            savePref({ speed: v });
            if (playing) void play(index, { speed: v });
          }}
        >
          {SPEEDS.map((s) => (
            <option key={s} value={s}>
              {s}x
            </option>
          ))}
        </select>
        {onFull && (
          <button type="button" onClick={onFull} aria-pressed={!!full} aria-label={full ? t(k("virtualClass.exitFull")) : t(k("virtualClass.full"))}>
            {full ? <Minimize2 className="size-5" aria-hidden /> : <Maximize2 className="size-5" aria-hidden />}
          </button>
        )}
      </div>
      <p className="avc-note" data-testid="explainer-voice-note" lang={locale} title={speechLang}>
        {voiceNote} {!draft && t(k("explainer.origin"))}
      </p>
    </section>
  );
}
