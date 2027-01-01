"use client";

/**
 * Pemutar video pembahasan マナビ先生 (user 2026-12-22, docs/60). Fitur TETAP dan sama di semua Kelas Virtual.
 *
 * Bukan file video: naskah yang sudah disetujui diputar langsung di browser, sehingga siswa bebas memilih bahasa
 * pengantar (Indonesia, 日本語, English), tanpa token AI. Mode penjelasan hanya diatur guru/admin di Add Material.
 * Papan ini tanpa foto Sensei (user 2026-12-26, docs/141). Sensei hanya ada di video HeyGen (explainer-video-player.tsx).
 * Suara: satu file audio per adegan dari server (docs/61): Jepang = VOICEVOX, Indonesia/Inggris = Supertonic 3. Adegan
 * berikutnya diunduh lebih awal. Suara browser hanya cadangan, dan bila itu pun tidak ada teks tetap berjalan.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { preload } from "react-dom";
import { Captions, CaptionsOff, Gauge, Languages, LayoutPanelTop, Loader2, Lock, MonitorPlay, Pause, Play, RotateCcw, SkipBack, SkipForward, Volume2, VolumeX } from "lucide-react";
import { VoiceSources } from "@/components/sources/voice-sources";
import { tipScene } from "@/components/class/board-tip";
import { ExplainerBoard, Ruby } from "@/components/class/explainer-board";
import { ExplainerVideoPlayer } from "@/components/class/explainer-video-player";
import { PlayerScreen, type MenuRow } from "@/components/class/player-screen";
import { SubtitlePicker, SubtitleStatus, subtitleLang, subtitleRow } from "@/components/class/subtitle-picker";
import { EXPLAIN_LANGS, clock, estimateSeconds, isFixedScene, sceneAudioUrl, sceneLang, speechParts, type ExplainLang, type ExplainMode, type Explainer } from "@/lib/explainers";
import type { ExplainerVideo } from "@/lib/explainer-videos";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import type { SenseiVoice, ServerVoice } from "@/lib/sensei-voice";
import { useSounding } from "@/lib/sounding";
import { speechSupported } from "@/lib/speech";
import { useSubtitles } from "@/lib/use-subtitles";
import { pickView, readPref, savePref, type Explained, type ExplainPref } from "@/lib/use-explainers";

const k = (key: string) => key as I18nKey;
const SPEEDS = [0.8, 1, 1.2];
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
  serverReady: boolean;
  /** Bahasa yang dibacakan suara server. */
  languages: string[];
  voice: ServerVoice;
  narrator?: string | null;
  onSpeaking: (on: boolean) => void;
  /** Diisi pemutar video: dipanggil ruang kelas saat suara lain mulai (docs/65). */
  interruptRef?: RefObject<(() => void) | null>;
};

/** Tab "Pembahasan" di ruang kelas. Isinya dimuat ruang kelas dan dipakai bersama Smartboard (docs/66). */
export function ExplainerPanel({ explained, sound, onEdit }: { explained: Explained; sound: PlayerVoice; /** Edit papan video, hanya untuk akun official. */ onEdit?: (videoId: string) => void }) {
  const { t } = useI18n();
  // Gambar ruangnya diunduh selagi daftar videonya dimuat, jadi ruangnya langsung lengkap (docs/238)
  preload("/classroom/studio/room-4.webp", { as: "image" });
  preload("/classroom/studio/desk-4.webp", { as: "image" });
  const message = (title: string, note: string, Icon = MonitorPlay) => (
    <div className="avr-empty" data-testid="explainer-empty">
      <Icon className="size-8" aria-hidden />
      <b>{title}</b>
      <p>{note}</p>
    </div>
  );
  if (explained.state === "locked") return message(t(k("explainer.lockedTitle")), t(k("explainer.lockedNote")), Lock);
  if (explained.state === "loading") return <p className="avr-empty">{t(k("explainer.loading"))}</p>;
  if (explained.state === "failed") return message(t(k("explainer.failedTitle")), t(k("explainer.failedNote")));
  if (explained.state !== "ready") return message(t(k("explainer.emptyTitle")), t(k("explainer.emptyNote")));
  return <ExplainerStage key={explained.key} scripts={explained.scripts} videos={explained.videos} sound={sound} onEdit={onEdit} />;
}

/** Video avatar dan papan bersuara untuk materi yang sama. Pilihan tampilan hanya muncul bila keduanya ada. */
function ExplainerStage({ scripts, videos, sound, onEdit }: { scripts: Explainer[]; videos: ExplainerVideo[]; sound: PlayerVoice; onEdit?: (videoId: string) => void }) {
  const { t } = useI18n();
  const [pref, setPref] = useState(readPref);
  const update = (p: Partial<ExplainPref>) => {
    savePref(p);
    setPref((x) => ({ ...x, ...p }));
  };
  const { video, view } = pickView({ scripts, videos }, pref);
  const viewRow: MenuRow[] =
    video && scripts.length > 0
      ? [
          {
            id: "view",
            label: t(k("explainer.video.view")),
            icon: <LayoutPanelTop aria-hidden />,
            options: (["video", "voice"] as const).map((v) => ({ id: v, label: t(k(`explainer.video.${v === "video" ? "asVideo" : "asVoice"}`)), on: view === v, testId: `explainer-view-${v}`, pick: () => update({ view: v }) })),
          },
        ]
      : [];
  if (view === "voice" || !video) return <ExplainerPlayer scripts={scripts} sound={sound} room={{ rows: viewRow }} />;
  const langRow: MenuRow = {
    id: "lang",
    label: t(k("explainer.lang")),
    icon: <Languages aria-hidden />,
    options: EXPLAIN_LANGS.map((l) => {
      const has = videos.some((v) => v.lang === l.id);
      // Bahasa tanpa video tetap bisa dipilih: dijelaskan papan bersuara
      return { id: l.id, label: l.label, lang: l.id, on: video.lang === l.id, off: !has && !scripts.length, testId: `explainer-lang-${l.id}`, pick: () => update(has ? { lang: l.id } : { lang: l.id, view: "voice" }) };
    }),
  };
  return <ExplainerVideoPlayer key={video.id} video={video} sound={sound} prefs={pref} onPrefs={savePref} room={{ rows: [langRow, ...viewRow], onEdit: onEdit && (() => onEdit(video.id)) }} />;
}

export function ExplainerPlayer({ scripts, sound, draft = false, room }: { scripts: Explainer[]; sound: PlayerVoice; /** Pratinjau admin: naskah belum tentu disetujui. */ draft?: boolean; /** Di ruang kelas: papan memenuhi ruang dan tombolnya di dalam layar (docs/149). rows = pilihan tambahan di menu. */ room?: { rows: MenuRow[] } }) {
  const { t, locale } = useI18n();
  const { voiceRef, serverReady, languages, voice, narrator, onSpeaking } = sound;
  const [lang, setLang] = useState<ExplainLang>(locale === "ja" || locale === "en" ? locale : "id");
  const [speed, setSpeed] = useState(1);
  const [cc, setCc] = useState(true);
  const [sub, setSub] = useState<string | null>(null);
  const [mute, setMute] = useState(false);
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(1);
  /** Papan menampilkan isi penuh, tetapi adegannya belum diputar: garis play tetap di awal adegan. */
  const [atStart, setAtStart] = useState(true);
  const [playing, setPlaying] = useState(false);
  useSounding(playing);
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
    setSub(subtitleLang(p.sub));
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
        const url = sceneAudioUrl(s, i, l, voice, narrator);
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
            void player.preloadFiles(next.map((n) => sceneAudioUrl(s, n, l, voice, narrator)));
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
    paused.current = languages.includes(lang) ? { url: sceneAudioUrl(script, index, lang, voice, narrator), at: voiceRef.current?.position ?? 0 } : null;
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
  // Subtitle Indonesia, Jepang, dan Inggris sudah ada di naskah. Bahasa lain diterjemahkan dari teks Indonesianya.
  const written = sub ? EXPLAIN_LANGS.find((x) => x.id === sub)?.id : lang;
  const subtitles = useSubtitles(`/study/explainers/${script.id}`, cc && !written ? sub : null, useMemo(() => script.scenes.map((s) => s.say.id).join("\n"), [script]));
  const translated = written ? undefined : subtitles.line(scene.say.id);
  const ccLang = translated ? sub! : (written ?? lang);
  const say = translated?.text ?? scene.say[written ?? lang];
  const pickSubtitle = (p: { cc: boolean; sub?: string | null }) => {
    setCc(p.cc);
    if (p.sub !== undefined) setSub(p.sub);
    savePref(p);
  };
  const langLabel = EXPLAIN_LANGS.find((x) => x.id === lang)!.label;
  const onServer = serverReady && languages.includes(lang);
  const source = heard ?? (onServer ? "server" : device === false ? "none" : "device");
  const voiceNote =
    source === "none"
      ? t(k("explainer.voiceNone"), { lang: langLabel })
      : source === "device" || !onServer
        ? t(k("explainer.voiceDevice"))
        : null;
  const total = clock(estimateSeconds(script.scenes, lang) / speed);
  // Satu garis play: tiap adegan memakai bagian garis sesuai perkiraan lamanya
  const weights = script.scenes.map((s) => Math.max(1, estimateSeconds([s], lang)));
  const sum = weights.reduce((a, b) => a + b, 0);
  const starts = weights.map((_, i) => weights.slice(0, i).reduce((a, b) => a + b, 0) / sum);
  const at = ended ? 1 : starts[index] + (atStart ? 0 : (progress * weights[index]) / sum);
  const toggle = () => (playing ? pause() : void play(ended ? 0 : index, { at: ended ? null : paused.current }));
  const toggleMute = () => {
    setMute(!mute);
    if (playing) void play(index, { mute: !mute });
  };
  const pickSpeed = (v: number) => {
    setSpeed(v);
    savePref({ speed: v });
    if (playing) void play(index, { speed: v });
  };
  const count = (
    <>
      {index + 1} / {script.scenes.length} <small title={t(k("explainer.length"))}>≈ {total}</small>
    </>
  );
  const stage = (
    <>
      <ExplainerBoard key={`${script.id}-${index}`} source={script.source} scene={scene} lang={lang} progress={progress} tip={index === tipScene(script.scenes)} />
      {waiting && (
        <p className="exp-wait" role="status" data-testid="explainer-waiting">
          <Loader2 className="size-4 animate-spin" aria-hidden /> {t(k("explainer.preparing"))}
        </p>
      )}
    </>
  );
  const caption = cc && (
    <p className="exp-cc" lang={ccLang} aria-live="polite" data-testid="explainer-caption">
      {fixed && ccLang !== "ja" ? (
        <>
          <span className="exp-cc-ja" lang="ja">
            <Ruby tokens={scene.say_tokens} />
          </span>
          <span className="exp-cc-tr">{say}</span>
        </>
      ) : ccLang === "ja" && scene.say_tokens.length ? (
        <Ruby tokens={scene.say_tokens} />
      ) : (
        say
      )}
    </p>
  );
  const track = (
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
  );
  const note = (
    <p className="avc-note" data-testid="explainer-voice-note" lang={locale} title={speechLang}>
      {voiceNote} {!draft && t(k("explainer.origin"))} <VoiceSources machine={source === "server"} newTab />
    </p>
  );
  const screen = `exp-screen is-plain${started ? "" : " is-idle"}`;

  if (room)
    return (
      <section className="exp is-room is-studio" aria-label={t(k("explainer.tab"))} data-testid="explainer-player" data-playing={playing} data-voice={heard ?? ""}>
        <PlayerScreen
          className={screen}
          buttons={{
            playing,
            ended,
            onPlay: toggle,
            onPrev: () => go(index - 1),
            onNext: () => go(index + 1),
            prevOff: index === 0,
            nextOff: index >= script.scenes.length - 1,
            time: count,
            mute,
            onMute: toggleMute,
            cc,
            onCc: () => pickSubtitle({ cc: !cc }),
            menu: [
              { id: "lang", label: t(k("explainer.lang")), icon: <Languages aria-hidden />, options: EXPLAIN_LANGS.map((x) => ({ id: x.id, label: x.label, lang: x.id, on: lang === x.id, testId: `explainer-lang-${x.id}`, pick: () => pickLang(x.id) })) },
              ...room.rows,
              subtitleRow(t, cc, sub, pickSubtitle),
              { id: "speed", label: t(k("explainer.speed")), icon: <Gauge aria-hidden />, options: SPEEDS.map((v) => ({ id: String(v), label: `${v}x`, on: v === speed, testId: `explainer-speed-${v}`, pick: () => pickSpeed(v) })) },
            ],
          }}
          track={track}
          caption={caption}
          status={cc && <SubtitleStatus lang={sub} subtitles={subtitles} />}
          note={note}
        >
          {stage}
        </PlayerScreen>
      </section>
    );
  return (
    <section className="exp is-studio" aria-label={t(k("explainer.tab"))} data-testid="explainer-player" data-playing={playing} data-voice={heard ?? ""}>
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
      </div>

      <div className={screen}>
        {stage}
      </div>

      {caption}
      <SubtitlePicker on={cc} lang={sub} subtitles={subtitles} onPick={pickSubtitle} />

      <div className="exp-bar">
        <button type="button" onClick={() => go(index - 1)} disabled={index === 0} aria-label={t(k("explainer.prev"))} data-testid="explainer-prev">
          <SkipBack className="size-5" aria-hidden />
        </button>
        <button
          type="button"
          className="is-main"
          onClick={toggle}
          aria-label={playing ? t(k("explainer.pause")) : ended ? t(k("explainer.replay")) : t(k("explainer.play"))}
          data-testid="explainer-play"
        >
          {playing ? <Pause className="size-5" aria-hidden /> : ended ? <RotateCcw className="size-5" aria-hidden /> : <Play className="size-5" aria-hidden />}
        </button>
        <button type="button" onClick={() => go(index + 1)} disabled={index >= script.scenes.length - 1} aria-label={t(k("explainer.next"))} data-testid="explainer-next">
          <SkipForward className="size-5" aria-hidden />
        </button>
        {track}
        <span className="exp-count">
          {count}
        </span>
        <button
          type="button"
          onClick={toggleMute}
          aria-pressed={mute}
          aria-label={mute ? t(k("explainer.unmute")) : t(k("explainer.mute"))}
        >
          {mute ? <VolumeX className="size-5" aria-hidden /> : <Volume2 className="size-5" aria-hidden />}
        </button>
        <button
          type="button"
          onClick={() => pickSubtitle({ cc: !cc })}
          aria-pressed={cc}
          aria-label={t(k("explainer.captions"))}
          data-testid="explainer-cc"
        >
          {cc ? <Captions className="size-5" aria-hidden /> : <CaptionsOff className="size-5" aria-hidden />}
        </button>
        <select
          value={speed}
          aria-label={t(k("explainer.speed"))}
          onChange={(e) => pickSpeed(Number(e.target.value))}
        >
          {SPEEDS.map((s) => (
            <option key={s} value={s}>
              {s}x
            </option>
          ))}
        </select>
      </div>
      {note}
    </section>
  );
}
