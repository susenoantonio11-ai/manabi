/**
 * Suara マナビ先生 untuk Kelas Virtual (user 2026-12-21: avatar harus terlihat berbicara, bukan suara dari fitur audio).
 *
 * Jalur utama: mesin TTS Jepang VOICEVOX di VPS (POST /study/tts, WAV per kalimat, suara laki-laki default). Audio
 * diputar lewat Web Audio sehingga keras-pelan suara yang BENAR-BENAR diputar bisa dibaca (AnalyserNode) dan
 * menggerakkan mulut avatar. Kalimat Indonesia dan Inggris dibacakan Supertonic 3 di VPS (docs/61). Suara bawaan
 * browser hanya cadangan bila server suara mati. Audionya tidak bisa dianalisis, jadi mulut digerakkan oleh event batas kata (onboundary) dari mesin suara perangkat. Bukan sinkron bibir
 * per fonem, dan UI tidak mengklaimnya.
 */
import { useEffect } from "react";
import { setSounding } from "@/lib/sounding";
import { guestHeaders, tryRefresh } from "@/lib/api";
import { EMULATED_MALE_PITCH, jaVoices, speechSupported, TTS_VOLUME } from "@/lib/speech";

export type ServerVoice = "male" | "female";
/** Level yang menentukan kecepatan bicara di server (satu tabel: PACE di backend/app/services/tts.py). */
let pace: string | null = null;
/** Pasang level halaman ini: semua ucapan Jepang di halaman ini memakai kecepatan levelnya (docs/185). */
export function useVoicePace(level: number | "jft" | null | undefined) {
  useEffect(() => {
    if (level !== "jft" && !(level && level >= 1 && level <= 5)) return;
    const before = pace;
    pace = String(level);
    return () => {
      pace = before;
    };
  }, [level]);
}
export type ServerVoiceStatus = {
  available: boolean;
  reason?: string;
  engine?: string;
  voices?: { id: ServerVoice; name: string; credit: string }[];
  default_voice?: ServerVoice;
  /** Bahasa yang punya suara server. Kosong pada server lama = hanya Jepang. */
  languages?: string[];
  multi_credit?: string;
  /** Suara resmi pembahasan yang dinyalakan admin (docs/85), menggantikan suara laki-laki server. */
  narrator?: string | null;
};

const BASE = "/api/v1/study";
const MAX_CHUNK = 120;

const wait = (ms: number) => new Promise<void>((done) => window.setTimeout(done, ms));

/**
 * Unduh audio dengan tahan gangguan: login yang habis di tengah video diperbarui, server yang sedang diganti (deploy)
 * atau jaringan putus dicoba lagi. Tanpa ini suara berhenti di tengah pembahasan (temuan 2026-12-22).
 */
async function audioFetch(url: string, init: RequestInit = {}, tries = 5): Promise<ArrayBuffer> {
  let refreshed = false;
  for (let n = 1; ; n++) {
    let status = 0;
    const abort = new AbortController();
    const cancel = () => abort.abort();
    const timer = window.setTimeout(cancel, 150_000);
    init.signal?.addEventListener("abort", cancel);
    try {
      init.signal?.throwIfAborted();
      const r = await fetch(url, { credentials: "same-origin", ...init, headers: { ...guestHeaders(), ...init.headers }, signal: abort.signal });
      if (r.ok) return await r.arrayBuffer();
      status = r.status;
    } catch {
      if (init.signal?.aborted) throw new Error("audio dibatalkan");
      /* jaringan putus atau terlalu lama: coba lagi */
    } finally {
      window.clearTimeout(timer);
      init.signal?.removeEventListener("abort", cancel);
    }
    if (status === 401 && !refreshed) {
      refreshed = true;
      if ((await tryRefresh()) || guestHeaders()["X-Manabi-Guest"]) continue;
    }
    if ((status >= 400 && status < 500 && status !== 429 && status !== 408) || n >= tries) throw new Error(`audio ${status}`);
    await wait(Math.min(8000, 700 * 2 ** (n - 1)));
  }
}

let statusPromise: Promise<ServerVoiceStatus> | null = null;

/** Status mesin suara server, dibaca sekali per halaman (jawaban gagal tidak disimpan). fresh = periksa lagi sekarang. */
export function serverVoiceStatus(fresh = false): Promise<ServerVoiceStatus> {
  if (fresh) statusPromise = null;
  statusPromise ??= audioFetch(`${BASE}/tts/status`, {}, 3)
    .then((b) => JSON.parse(new TextDecoder().decode(b)) as ServerVoiceStatus)
    .catch(() => {
      statusPromise = null;
      return { available: false, reason: "network" };
    });
  return statusPromise;
}

/** Bahasa ini dibacakan suara server? */
export const serverSpeaks = (st: ServerVoiceStatus | null, lang: string) => !!st?.available && (st.languages ?? ["ja"]).includes(lang.slice(0, 2).toLowerCase());

const hasJapanese = (s: string) => /[\u3040-\u30ff\u3400-\u9fff]/.test(s);

/** Pecah teks menjadi kalimat pendek (dibaca per kalimat, kalimat pertama cepat terdengar). */
export function splitForVoice(text: string, max = MAX_CHUNK): string[] {
  const out: string[] = [];
  for (const raw of text.replace(/\s+/g, " ").split(/(?<=[。！？!?\n]|\.\s)/)) {
    let s = raw.trim();
    while (s.length > max) {
      const cut = Math.max(s.lastIndexOf("、", max), s.lastIndexOf(" ", max));
      const at = cut > 20 ? cut + 1 : max;
      out.push(s.slice(0, at).trim());
      s = s.slice(at).trim();
    }
    if (s) out.push(s);
  }
  return out;
}

/** Hanya teks yang sebagian besar Jepang dikirim ke VOICEVOX (mesin ini tidak bisa membaca bahasa Indonesia). */
export function suitsServerVoice(text: string, lang: string) {
  if (!lang.toLowerCase().startsWith("ja")) return false;
  const jp = (text.match(/[\u3040-\u30ff\u3400-\u9fff]/g) ?? []).length;
  const latin = (text.match(/[A-Za-z]/g) ?? []).length;
  return hasJapanese(text) && jp >= latin;
}

const ID_WORDS = /\b(yang|dan|di|ke|dari|untuk|dengan|ini|itu|adalah|tidak|bisa|kata|kalimat|artinya|contoh|kalau|jika|setelah|karena|kamu|saya|pola|atau|pada)\b/gi;
const EN_WORDS = /\b(the|and|of|to|is|are|in|for|with|this|that|it|you|not|can|means|example|if|when|after|because|word|sentence|use|used|or)\b/gi;

/**
 * Bahasa suara satu jawaban Sensei (docs/151). lang = bahasa jawaban yang dipilih siswa. Indonesia, Inggris, dan Jepang
 * dibaca lagi dari jawabannya, karena siswa bisa meminta satu jawaban dalam bahasa lain. Contoh Jepang di dalam jawaban Indonesia atau Inggris tetap dibacakan suara Jepang server.
 */
export function answerLang(text: string, lang: string): string {
  if (!["id", "en", "ja"].includes(lang)) return lang;
  const id = (text.match(ID_WORDS) ?? []).length;
  const en = (text.match(EN_WORDS) ?? []).length;
  if (id !== en) return id > en ? "id" : "en";
  if (hasJapanese(text) && !id) return "ja";
  return lang === "en" ? "en" : "id";
}

type Ctx = AudioContext;
type Result = "done" | "stopped" | "failed";

/**
 * Pemutar suara Sensei. onLevel(0..1) dipanggil tiap frame selama berbicara, 0 saat diam.
 * Satu pemutar per ruang kelas; speak() baru menghentikan yang sedang berjalan.
 */
export class SenseiVoice {
  private ctx: Ctx | null = null;
  private source: AudioBufferSourceNode | null = null;
  private raf = 0;
  private token = 0;
  private level = 0;
  private pulseUntil = 0;
  /** Satu elemen audio untuk file adegan: panjang berapa pun, bisa dijeda dan dipercepat tanpa sintesis ulang. */
  private el: HTMLAudioElement | null = null;
  private elNode: MediaElementAudioSourceNode | null = null;
  private endFile: ((r: Result) => void) | null = null;
  private files = new Map<string, Promise<string>>();
  /** WAV yang sudah atau sedang diunduh, supaya potongan pendek di tengah kalimat langsung berbunyi. */
  private wavs = new Map<string, Promise<ArrayBuffer>>();
  /** Potongan yang masih diunduh, supaya yang tidak jadi dipakai bisa dibatalkan. */
  private loading = new Map<string, AbortController>();

  constructor(private onLevel: (v: number) => void) {}

  /** Panggil di dalam klik (kebijakan autoplay browser). */
  unlock() {
    if (typeof window === "undefined") return;
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx ??= new AC();
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  stop() {
    this.token++;
    try {
      this.source?.stop();
    } catch {
      /* sudah berhenti */
    }
    this.source = null;
    this.el?.pause();
    this.endFile?.("stopped");
    if (speechSupported()) window.speechSynthesis.cancel();
    this.halt();
  }

  dispose() {
    this.stop();
    this.prepareClips([]);
    for (const f of this.files.values()) void f.then(URL.revokeObjectURL).catch(() => undefined);
    this.files.clear();
    this.el = null;
    this.elNode = null;
    void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
  }

  private halt() {
    setSounding(this, false);
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.level = 0;
    this.onLevel(0);
  }

  /** Analisis keras-pelan audio yang sedang diputar, untuk mulut avatar. */
  private meter(ctx: AudioContext) {
    setSounding(this, true);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.connect(ctx.destination);
    const buf = new Float32Array(analyser.fftSize);
    const tick = () => {
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      const rms = Math.sqrt(sum / buf.length);
      // Peta RMS ke bukaan mulut, dengan pelepasan lebih lambat dari serangan agar tidak bergetar
      const target = Math.min(1, Math.max(0, (rms - 0.006) * 11));
      this.level = target > this.level ? this.level + (target - this.level) * 0.6 : this.level + (target - this.level) * 0.25;
      this.onLevel(this.level);
      this.raf = requestAnimationFrame(tick);
    };
    return { analyser, tick };
  }

  private file(url: string): Promise<string> {
    const hit = this.files.get(url);
    if (hit) return hit;
    const p = audioFetch(url).then((b) => URL.createObjectURL(new Blob([b], { type: "audio/mpeg" })));
    p.catch(() => this.files.delete(url));
    this.files.set(url, p);
    if (this.files.size > 8) {
      const [old, f] = this.files.entries().next().value!;
      this.files.delete(old);
      void f.then(URL.revokeObjectURL).catch(() => undefined);
    }
    return p;
  }

  /** Unduh file adegan berikutnya sebelum gilirannya, satu per satu. */
  async preloadFiles(urls: string[]) {
    for (const url of urls) await this.file(url).catch(() => undefined);
  }

  /** Posisi file yang sedang diputar (detik), untuk melanjutkan setelah dijeda. */
  get position() {
    return this.el && !this.el.ended ? this.el.currentTime : 0;
  }

  /**
   * Putar satu file audio server sampai habis. Penjaga memeriksa tiap 2 detik: bila posisi tidak maju, pemutaran
   * dibangunkan lagi. Setelah beberapa kali gagal hasilnya "failed", jadi pembahasan tidak pernah macet.
   */
  async playFile(url: string, { speed = 1, from = 0, onStart, onProgress }: { speed?: number; from?: number; onStart?: () => void; onProgress?: (v: number) => void } = {}): Promise<Result> {
    this.stop();
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return "failed";
    const my = this.token;
    let src: string;
    try {
      src = await this.file(url);
    } catch {
      return my === this.token ? "failed" : "stopped";
    }
    if (my !== this.token) return "stopped";
    if (!this.el) {
      this.el = new Audio();
      this.elNode = ctx.createMediaElementSource(this.el);
    }
    const el = this.el;
    const node = this.elNode!;
    const { analyser, tick } = this.meter(ctx);
    node.connect(analyser);
    el.src = src;
    el.defaultPlaybackRate = speed;
    el.playbackRate = speed;
    let guard = 0;
    const result = await new Promise<Result>((resolve) => {
      this.endFile = resolve;
      let last = -1;
      let stuck = 0;
      let begun = false;
      el.onloadedmetadata = () => {
        if (from > 0 && from < el.duration - 0.3) el.currentTime = from;
      };
      el.onplaying = () => {
        if (!begun) onStart?.();
        begun = true;
        if (!this.raf) this.raf = requestAnimationFrame(tick);
      };
      el.ontimeupdate = () => el.duration > 0 && onProgress?.(Math.min(1, el.currentTime / el.duration));
      el.onended = () => resolve("done");
      el.onerror = () => resolve("failed");
      const start = () => void el.play().catch((e: DOMException) => (e.name === "NotAllowedError" ? resolve("failed") : undefined));
      start();
      guard = window.setInterval(() => {
        if (el.currentTime !== last) {
          last = el.currentTime;
          stuck = 0;
          return;
        }
        if (++stuck > 4) return resolve("failed");
        if (ctx.state !== "running") void ctx.resume();
        start();
      }, 2000);
    });
    window.clearInterval(guard);
    el.onended = el.onerror = el.ontimeupdate = el.onplaying = el.onloadedmetadata = null;
    node.disconnect();
    analyser.disconnect();
    if (my !== this.token) return "stopped";
    this.endFile = null;
    el.pause();
    this.halt();
    return result;
  }

  private wav(text: string, voice: ServerVoice, speed: number, lang: string, level: string | null, keep: boolean): Promise<ArrayBuffer> {
    const key = `${lang}|${voice}|${speed}|${level}|${text}`;
    const hit = this.wavs.get(key);
    if (hit) return hit;
    const p = audioFetch(`${BASE}/tts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voice, speed, lang, level, keep }),
    });
    p.catch(() => this.wavs.delete(key));
    this.wavs.set(key, p);
    if (this.wavs.size > 60) this.wavs.delete(this.wavs.keys().next().value!);
    return p;
  }

  /** Potongan pendek yang sudah disimpan server (GET), misalnya bacaan satu kanji. */
  private clip(url: string): Promise<ArrayBuffer> {
    const hit = this.wavs.get(url);
    if (hit) return hit;
    const abort = new AbortController();
    this.loading.set(url, abort);
    const p = audioFetch(url, { signal: abort.signal }).finally(() => this.loading.get(url) === abort && this.loading.delete(url));
    p.catch(() => this.wavs.get(url) === p && this.wavs.delete(url));
    this.wavs.set(url, p);
    if (this.wavs.size > 60) this.wavs.delete(this.wavs.keys().next().value!);
    return p;
  }

  /**
   * Siapkan potongan yang sebentar lagi diputar. Unduhan lain dibatalkan, supaya kartu yang dilewati cepat tidak menumpuk
   * dan menahan permintaan halaman yang lain.
   */
  prepareClips(urls: string[]) {
    for (const [url, abort] of this.loading)
      if (!urls.includes(url)) {
        this.wavs.delete(url);
        abort.abort();
      }
    for (const url of urls) void this.clip(url).catch(() => undefined);
  }

  /** Putar satu potongan pendek. Lewat Web Audio, jadi tetap berbunyi di iPhone saat mulainya bukan dari ketukan. */
  playClip(url: string): Promise<Result> {
    return this.playAll([() => this.clip(url)]);
  }

  private async decode(load: () => Promise<ArrayBuffer>): Promise<AudioBuffer> {
    const data = await load();
    if (!this.ctx) throw new Error("no audio context");
    return this.ctx.decodeAudioData(data.slice(0));
  }

  /** Suara server: mulut digerakkan oleh amplitudo audio yang diputar. "failed" = pakai suara perangkat. */
  speakServer(
    sentences: string[],
    { voice = "male", speed = 1, lang = "ja", keep = true, onChunk }: { voice?: ServerVoice; speed?: number; lang?: string; /** false = ucapan sekali pakai (jawaban chat), tidak disimpan server. */ keep?: boolean; /** Potongan ke-n mulai berbunyi. */ onChunk?: (i: number) => void } = {},
  ): Promise<Result> {
    const level = pace;
    return this.playAll(sentences.map((s) => () => this.wav(s, voice, speed, lang, level, keep)), onChunk);
  }

  /** Bacakan jawaban chat di luar kelas (docs/201). Kalimatnya ditandatangani server, jadi tamu hanya bisa mendengar jawaban Sensei. */
  speakSigned(lines: { text: string; key: string }[], { voice, lang }: { voice: ServerVoice; lang: string }): Promise<Result> {
    return this.playAll(
      lines.map((x) => () => audioFetch("/api/v1/site/sensei/voice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...x, voice, lang }) }, 2)),
    );
  }

  private async playAll(loads: (() => Promise<ArrayBuffer>)[], onChunk?: (i: number) => void): Promise<Result> {
    this.stop();
    this.unlock();
    const ctx = this.ctx;
    if (!ctx || !loads.length) return "failed";
    const my = this.token;
    const { analyser, tick } = this.meter(ctx);
    let next: Promise<AudioBuffer> | null = this.decode(loads[0]);
    try {
      for (let i = 0; i < loads.length; i++) {
        const audio = await next!;
        if (my !== this.token) return "stopped";
        next = i + 1 < loads.length ? this.decode(loads[i + 1]) : null;
        next?.catch(() => undefined);
        if (ctx.state !== "running") await Promise.race([ctx.resume(), wait(1500)]);
        await new Promise<void>((resolve) => {
          const src = ctx.createBufferSource();
          src.buffer = audio;
          src.connect(analyser);
          // Konteks audio yang dibekukan browser tidak pernah mengirim onended, jadi ada batas waktunya
          const limit = window.setTimeout(resolve, audio.duration * 1000 + 3000);
          src.onended = () => {
            window.clearTimeout(limit);
            resolve();
          };
          this.source = src;
          src.start();
          onChunk?.(i);
          if (!this.raf) this.raf = requestAnimationFrame(tick);
        });
        if (my !== this.token) return "stopped";
      }
      return "done";
    } catch {
      return my === this.token ? "failed" : "stopped";
    } finally {
      if (my === this.token) {
        this.source = null;
        this.halt();
      }
      analyser.disconnect();
    }
  }

  /**
   * Suara perangkat (Web Speech). Audionya tidak bisa dianalisis, jadi mulut bergerak dari event batas kata yang
   * dikirim mesin suara perangkat saat kata itu diucapkan.
   */
  async speakDevice(text: string, lang: string, rate = 1): Promise<Result> {
    this.stop();
    if (!speechSupported()) return "failed";
    const my = this.token;
    // Chrome memutus ucapan panjang setelah sekitar 15 detik tanpa memberi tahu, jadi dibaca per kalimat pendek
    for (const chunk of splitForVoice(text.slice(0, 1500), 150)) {
      setSounding(this, true);
      const r = await this.utter(chunk, lang, rate, my);
      if (r !== "done") return r;
    }
    return "done";
  }

  private utter(text: string, lang: string, rate: number, my: number): Promise<Result> {
    const synth = window.speechSynthesis;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    const prefix = lang.slice(0, 2).toLowerCase();
    const v = jaVoices();
    const voice = prefix === "ja" ? v.male[0] ?? v.all[0] : synth.getVoices().find((x) => x.lang.toLowerCase().startsWith(prefix));
    if (voice) u.voice = voice;
    if (prefix === "ja" && !v.male.length) u.pitch = EMULATED_MALE_PITCH;
    u.volume = TTS_VOLUME;
    u.rate = rate;
    let boundaries = 0;
    let started = 0;
    const tick = () => {
      const t = performance.now();
      // Sebagian suara perangkat (mis. suara online Chrome) tidak mengirim event batas kata. Bila 500 ms setelah mulai
      // belum ada satu pun, mulut mengikuti status "sedang berbicara" dari mesin suara perangkat dengan pola suku kata.
      const fallback = boundaries === 0 && started > 0 && t - started > 500 && synth.speaking && !synth.paused;
      const talking = t < this.pulseUntil || fallback;
      const target = talking ? 0.5 + 0.45 * Math.abs(Math.sin(t / 70)) * (0.6 + 0.4 * Math.abs(Math.sin(t / 230))) : 0;
      this.level += (target - this.level) * (target > this.level ? 0.5 : 0.2);
      this.onLevel(this.level);
      this.raf = requestAnimationFrame(tick);
    };
    u.onboundary = (e) => {
      // Perkiraan lama kata dari panjangnya (tidak ada data durasi dari browser)
      boundaries++;
      const len = e.charLength || 3;
      this.pulseUntil = performance.now() + Math.min(600, 90 + len * 70);
    };
    return new Promise((resolve) => {
      let limit = 0;
      const end = (r: Result) => {
        window.clearTimeout(limit);
        if (my === this.token) this.halt();
        resolve(r);
      };
      const guard = (ms: number, r: Result) => {
        window.clearTimeout(limit);
        limit = window.setTimeout(() => {
          const mine = my === this.token;
          if (mine) synth.cancel();
          end(mine ? r : "stopped");
        }, ms);
      };
      guard(5000, "failed"); // suara perangkat tidak pernah mulai
      u.onstart = () => {
        guard(5000 + (text.length * (prefix === "ja" ? 330 : 150)) / rate, "done");
        started = performance.now();
        this.pulseUntil = started + 300;
        if (!this.raf) this.raf = requestAnimationFrame(tick);
      };
      u.onend = () => end(my === this.token ? "done" : "stopped");
      u.onerror = () => end(my === this.token ? "failed" : "stopped");
      synth.cancel();
      synth.speak(u);
    });
  }
}
