"use client";

/**
 * Adegan percakapan buku 会話 di layar Smart Classroom (docs/248): gambar orang yang sedang mengobrol, balon di atas kepala yang
 * berbicara, mulut yang bergerak hanya selama suaranya berbunyi, suara suasana, dan main peran (giliran siswa tanpa suara, lalu contohnya).
 * Gambarnya berasal dari paket buku yang hanya bisa diunggah akun official.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { bookSound } from "@/components/about/curriculum-api";
import { fill } from "@/components/course/jlpt-text";
import { RubyLine } from "@/components/questions/ruby-line";
import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { useSounding } from "@/lib/sounding";
import type { BookPictures, BookTalk } from "./conversation-book";
import "./conversation-stage.css";

const TEXT: Record<AuthLocale, { scenes: string; roles: string; listen: string; be: string; turn: string; hint: string; play: string; stop: string; again: string; prev: string; next: string; slow: string; hide: string; ambience: string; line: string; failed: string }> = {
  id: { scenes: "Pilih percakapan", roles: "Pilih peran", listen: "Dengarkan saja", be: "Saya jadi {x}", turn: "Giliranmu", hint: "Petunjuk: {x}", play: "Putar", stop: "Jeda", again: "Putar lagi", prev: "Kalimat sebelumnya", next: "Kalimat berikutnya", slow: "Pelan", hide: "Tutup teks", ambience: "Suasana", line: "{a} dari {n}", failed: "Suaranya belum bisa diputar. Coba lagi sebentar." },
  en: { scenes: "Choose a conversation", roles: "Choose a role", listen: "Just listen", be: "I am {x}", turn: "Your turn", hint: "Hint: {x}", play: "Play", stop: "Pause", again: "Play again", prev: "Previous sentence", next: "Next sentence", slow: "Slow", hide: "Hide text", ambience: "Background", line: "{a} of {n}", failed: "The sound could not be played. Try again in a moment." },
  ja: { scenes: "会話を選ぶ", roles: "役を選ぶ", listen: "聞くだけ", be: "{x}になる", turn: "あなたの番", hint: "ヒント：{x}", play: "再生", stop: "一時停止", again: "もう一度", prev: "前の文", next: "次の文", slow: "ゆっくり", hide: "文字を隠す", ambience: "まわりの音", line: "{n}文中{a}文目", failed: "音声を再生できませんでした。少ししてからもう一度試してください。" },
};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Suasana 13 detik dari rumus, bagian ini sambung bila diulang. */
const LOOP: [number, number] = [0.3, 12.3];
const sentences = (ja: string) => (ja.match(/[^。？]+[。？]?/g) ?? [ja]).map((x) => x.trim()).filter(Boolean);

/** Suara percakapan lewat Web Audio, supaya potongannya tepat dan suasananya menyambung. */
class StageSound {
  private ctx: AudioContext | null = null;
  private files = new Map<string, Promise<AudioBuffer>>();
  private voice: AudioBufferSourceNode | null = null;
  private back: { node: AudioBufferSourceNode; gain: GainNode } | null = null;

  constructor(private version: string) {}

  /** Dipanggil langsung dari sentuhan, supaya ponsel mengizinkan suaranya. */
  async open() {
    this.ctx ??= new AudioContext();
    if (this.ctx.state !== "running") await Promise.race([this.ctx.resume(), wait(600)]);
  }
  private load(file: string) {
    let got = this.files.get(file);
    if (!got) {
      got = bookSound(this.version, file)
        .then((url) => fetch(url))
        .then((r) => r.arrayBuffer())
        .then((b) => this.ctx!.decodeAudioData(b));
      got.catch(() => this.files.delete(file));
      this.files.set(file, got);
    }
    return got;
  }
  async say(file: string, [from, length]: [number, number], rate: number, alive: () => boolean, onStart: () => void) {
    const buffer = await this.load(file);
    if (!alive()) return;
    const node = this.ctx!.createBufferSource();
    node.buffer = buffer;
    node.playbackRate.value = rate;
    node.connect(this.ctx!.destination);
    this.voice = node;
    const ended = new Promise((r) => (node.onended = r));
    node.start(0, from, length);
    onStart();
    await Promise.race([ended, wait((length / rate) * 1000 + 500)]);
  }
  async ambience(file: string, alive: () => boolean) {
    const buffer = await this.load(file).catch(() => null);
    if (!buffer || this.back || !alive()) return;
    const node = this.ctx!.createBufferSource();
    const gain = this.ctx!.createGain();
    node.buffer = buffer;
    node.loop = true;
    [node.loopStart, node.loopEnd] = LOOP;
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(1, this.ctx!.currentTime, 0.4);
    node.connect(gain).connect(this.ctx!.destination);
    node.start(0, LOOP[0]);
    this.back = { node, gain };
  }
  hush() {
    const back = this.back;
    if (!back) return;
    this.back = null;
    back.gain.gain.setTargetAtTime(0, this.ctx!.currentTime, 0.25);
    back.node.stop(this.ctx!.currentTime + 1.2);
  }
  quiet() {
    try {
      this.voice?.stop();
    } catch {
      /* sudah berhenti sendiri */
    }
    this.voice = null;
  }
  close() {
    this.quiet();
    void this.ctx?.close();
    this.ctx = null;
    this.files.clear();
    this.back = null;
  }
}

export function ConversationStage({ version, talks, pictures }: { version: string; talks: BookTalk[]; pictures: BookPictures }) {
  const { locale } = useI18n();
  const T = TEXT[locale];
  const [scene, setScene] = useState(0);
  const [at, setAt] = useState(0);
  const [role, setRole] = useState("");
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  /** Lama giliran siswa dalam milidetik selama batangnya berjalan. */
  const [turn, setTurn] = useState<number | null>(null);
  /** Kalimat siswa sudah dibuka: setelah gilirannya, atau saat ia menggeser kalimatnya sendiri. */
  const [open, setOpen] = useState(false);
  const [speaking, setSpeaking] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [around, setAround] = useState(true);
  const [failed, setFailed] = useState(false);
  const run = useRef(0);
  const opts = useRef({ slow, around });
  const sound = useRef<StageSound | null>(null);
  useSounding(playing);
  useEffect(() => {
    opts.current = { slow, around };
  }, [slow, around]);

  const stop = useCallback(() => {
    run.current += 1;
    sound.current?.quiet();
    sound.current?.hush();
    setPlaying(false);
    setTurn(null);
    setSpeaking(null);
  }, []);
  useEffect(
    () => () => {
      run.current += 1;
      sound.current?.close();
      sound.current = null;
    },
    [version],
  );
  // Tab ditinggalkan: percakapannya berhenti di kalimat itu
  useEffect(() => {
    const away = () => document.hidden && stop();
    document.addEventListener("visibilitychange", away);
    return () => document.removeEventListener("visibilitychange", away);
  }, [stop]);

  const talk = talks[scene];
  const line = talk.lines[at];
  const cast = useMemo(() => [...new Map(talk.lines.map((l) => [l.who, l.name]))], [talk]);

  const play = async (which: BookTalk, from: number, as: string) => {
    stop();
    const id = run.current;
    const alive = () => id === run.current;
    setFailed(false);
    setEnded(false);
    setPlaying(true);
    const player = (sound.current ??= new StageSound(version));
    try {
      await player.open();
      if (opts.current.around) void player.ambience(which.ambience, alive);
      for (let i = from; i < which.lines.length; i++) {
        const l = which.lines[i];
        const length = l.at[1];
        setAt(i);
        setOpen(false);
        if (as === l.who) {
          const ms = Math.max(2200, length * 1700 + 700);
          setTurn(ms);
          await wait(ms);
          if (!alive()) return;
          setTurn(null);
          setOpen(true);
        }
        await player.say(which.sound, l.at, opts.current.slow ? 0.78 : 1, alive, () => setSpeaking(l.who));
        if (!alive()) return;
        setSpeaking(null);
        await wait(l.pause * (opts.current.slow ? 1.3 : 1));
        if (!alive()) return;
      }
      setEnded(true);
      stop();
    } catch {
      if (!alive()) return;
      stop();
      setFailed(true);
    }
  };
  const pick = (i: number) => {
    stop();
    setScene(i);
    setAt(0);
    setRole("");
    setEnded(false);
    setOpen(false);
  };
  const move = (by: number) => {
    stop();
    setEnded(false);
    setOpen(true);
    setAt((n) => Math.max(0, Math.min(talk.lines.length - 1, n + by)));
  };
  const mine = role === line.who;
  const secret = mine && !open;

  return (
    <div className="kws" data-testid="conversation-stage" data-scene={talk.id} data-line={at} data-playing={playing}>
      <div className="kws-side">
        <div className="kws-row kws-scenes" role="group" aria-label={T.scenes}>
          {talks.map((x, i) => (
            <button key={x.id} type="button" aria-pressed={i === scene} onClick={() => pick(i)} data-testid={`stage-scene-${i + 1}`}>
              {i + 1}. {x.title}
            </button>
          ))}
        </div>
        <p className="kws-note">{talk.note}</p>
        <div className="kws-row kws-roles" role="group" aria-label={T.roles}>
          {[["", T.listen] as const, ...cast.map(([who, name]) => [who, fill(T.be, { x: name })] as const)].map(([who, label]) => (
            <button
              key={who}
              type="button"
              className="is-role"
              aria-pressed={role === who}
              onClick={() => {
                setRole(who);
                void play(talk, 0, who);
              }}
              data-testid={`stage-role-${who || "listen"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="kws-main">
        <Scene svg={pictures[line.panel] ?? ""} who={line.who} speaking={speaking} slow={slow} refit={`${talk.id}-${at}-${secret}-${hidden}`}>
          <p className={`kws-say${mine ? " is-mine" : ""}`} lang={secret ? locale : "ja"} translate={secret ? undefined : "no"} data-testid="stage-line">
            {secret
              ? T.turn
              : hidden
                ? "・・・"
                : sentences(line.ja).map((x, i) => (
                    <span key={i}>
                      <RubyLine text={x} />
                    </span>
                  ))}
            {turn != null && (
              <span className="kws-time" data-testid="stage-turn">
                <i style={{ animationDuration: `${turn}ms` }} />
              </span>
            )}
          </p>
        </Scene>
        <p className="kws-tr" data-testid="stage-meaning">
          {hidden && !mine ? "" : mine ? fill(T.hint, { x: line.tr }) : line.tr}
          <small>
            {line.name}, {fill(T.line, { a: at + 1, n: talk.lines.length })}
          </small>
        </p>
        <div className="kws-row kws-bar">
          <button type="button" className="is-icon" onClick={() => move(-1)} disabled={at === 0} aria-label={T.prev}>
            <ChevronLeft aria-hidden />
          </button>
          <button type="button" className="is-play" onClick={() => (playing ? stop() : void play(talk, ended || at === talk.lines.length - 1 ? 0 : at, role))} data-testid="stage-play">
            {playing ? <Pause aria-hidden /> : <Play aria-hidden />} {playing ? T.stop : ended ? T.again : T.play}
          </button>
          <button type="button" className="is-icon" onClick={() => move(1)} disabled={at === talk.lines.length - 1} aria-label={T.next} data-testid="stage-next">
            <ChevronRight aria-hidden />
          </button>
          <button type="button" aria-pressed={slow} onClick={() => setSlow(!slow)} data-testid="stage-slow">
            {T.slow}
          </button>
          <button type="button" aria-pressed={hidden} onClick={() => setHidden(!hidden)} data-testid="stage-hide">
            {T.hide}
          </button>
          <button
            type="button"
            aria-pressed={around}
            onClick={() => {
              const on = !around;
              setAround(on);
              const id = run.current;
              if (!on) sound.current?.hush();
              else if (playing) void sound.current?.ambience(talk.ambience, () => id === run.current);
            }}
            data-testid="stage-ambience"
          >
            {T.ambience}
          </button>
        </div>
      </div>
      {failed && (
        <p role="alert" className="kws-note">
          {T.failed}
        </p>
      )}
    </div>
  );
}

const show = (el: Element | null, on: boolean) => {
  if (el instanceof SVGElement) el.style.display = on ? "" : "none";
};

/** Gambarnya, kamera yang mengikuti tokoh yang berbicara di layar sempit, mulutnya, dan letak balonnya. */
function Scene({ svg, who, speaking, slow, refit, children }: { svg: string; who: string; speaking: string | null; slow: boolean; refit: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const art = useRef<HTMLDivElement>(null);
  // Gambarnya ditulis langsung: React tidak mengubah isi SVG yang mulutnya sedang digerakkan
  useLayoutEffect(() => {
    if (art.current) art.current.innerHTML = svg;
  }, [svg]);

  useLayoutEffect(() => {
    const frame = box.current;
    if (!frame) return;
    const place = () => {
      const picture = art.current?.querySelector("svg");
      const person = picture?.querySelector(`.orang[data-t="${who}"]`);
      const say = frame.querySelector<HTMLElement>(".kws-say");
      if (!picture || !person || !say || !frame.clientHeight) return;
      const view = (picture.dataset.view ??= picture.getAttribute("viewBox") ?? "0 0 880 466");
      const [x, y, w, h] = view.split(" ").map(Number);
      const ratio = frame.clientWidth / frame.clientHeight;
      let [left, width, fit] = [x, w, "meet"];
      if (ratio < w / h) {
        width = h * ratio;
        const middle = Number(/translate\(([-\d.]+)/.exec(person.getAttribute("transform") ?? "")?.[1] ?? x + w / 2);
        left = Math.max(x, Math.min(x + w - width, middle - width * (middle < x + w / 2 ? 0.42 : 0.58)));
        fit = "slice";
      }
      picture.setAttribute("viewBox", [left, y, width, h].join(" "));
      picture.setAttribute("preserveAspectRatio", `xMidYMax ${fit}`);
      // Semua letak dalam persen, jadi tetap tepat saat papannya diperkecil atau diperbesar
      const all = frame.getBoundingClientRect();
      const head = (person.querySelector(".kpl") ?? person).getBoundingClientRect();
      say.style.left = "0";
      const own = say.getBoundingClientRect();
      const wide = own.width / all.width;
      const center = (head.left + head.width / 2 - all.left) / all.width;
      const from = Math.max(0.012, Math.min(0.988 - wide, center - wide / 2));
      const top = (head.top - all.top - own.height) / all.height - 0.045;
      say.style.left = `${from * 100}%`;
      say.style.top = `${Math.max(0.012, top) * 100}%`;
      say.style.setProperty("--tip", `${Math.max(8, Math.min(92, ((center - from) / wide) * 100))}%`);
    };
    place();
    const size = new ResizeObserver(place);
    size.observe(frame);
    void document.fonts?.ready.then(place);
    return () => size.disconnect();
  }, [svg, who, refit]);

  // Hanya yang sedang berbicara yang membuka mulut
  useEffect(() => {
    if (!speaking || !art.current) return;
    const people = [...art.current.querySelectorAll(".orang")];
    const before = people.flatMap((p) => [".m0", ".m1"].map((q) => p.querySelector<SVGElement>(q))).map((el) => [el, el?.style.display] as const);
    for (const p of people) {
      show(p.querySelector(".m0"), true);
      show(p.querySelector(".m1"), false);
    }
    const mouths = people.filter((p) => p.getAttribute("data-t") === speaking);
    let wide = false;
    const flap = () => {
      wide = !wide;
      for (const p of mouths) {
        show(p.querySelector(".m0"), !wide);
        show(p.querySelector(".m1"), wide);
      }
    };
    flap();
    const timer = window.setInterval(flap, slow ? 190 : 135);
    return () => {
      window.clearInterval(timer);
      for (const [el, display] of before) if (el) el.style.display = display ?? "";
    };
  }, [speaking, slow, svg]);

  return (
    <div className="kws-scene" ref={box} data-testid="stage-scene" data-speaking={speaking ?? ""}>
      <div ref={art} className="kws-art" aria-hidden />
      {children}
    </div>
  );
}
