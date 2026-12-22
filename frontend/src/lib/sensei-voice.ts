/**
 * Suara マナビ先生 untuk Kelas Virtual (user 2026-12-21: avatar harus terlihat berbicara, bukan suara dari fitur audio).
 *
 * Jalur utama: mesin TTS Jepang VOICEVOX di VPS (POST /study/tts, WAV per kalimat, suara laki-laki default). Audio
 * diputar lewat Web Audio sehingga keras-pelan suara yang BENAR-BENAR diputar bisa dibaca (AnalyserNode) dan
 * menggerakkan mulut avatar. Suara bawaan browser tidak bisa dianalisis, jadi untuk teks non-Jepang atau bila server
 * suara mati, mulut digerakkan oleh event batas kata (onboundary) dari mesin suara perangkat. Bukan sinkron bibir
 * per fonem, dan UI tidak mengklaimnya.
 */
import { EMULATED_MALE_PITCH, jaVoices, speechSupported, TTS_VOLUME } from "@/lib/speech";

export type ServerVoice = "male" | "female";
export type ServerVoiceStatus = {
  available: boolean;
  reason?: string;
  engine?: string;
  voices?: { id: ServerVoice; name: string; credit: string }[];
  default_voice?: ServerVoice;
};

const BASE = "/api/v1/study";
const MAX_CHUNK = 120;

let statusPromise: Promise<ServerVoiceStatus> | null = null;

/** Status mesin suara server, dibaca sekali per halaman. */
export function serverVoiceStatus(): Promise<ServerVoiceStatus> {
  statusPromise ??= fetch(`${BASE}/tts/status`, { credentials: "same-origin" })
    .then((r) => (r.ok ? (r.json() as Promise<ServerVoiceStatus>) : { available: false, reason: `http_${r.status}` }))
    .catch(() => ({ available: false, reason: "network" }));
  return statusPromise;
}

const hasJapanese = (s: string) => /[\u3040-\u30ff\u3400-\u9fff]/.test(s);

/** Pecah teks menjadi kalimat pendek (VOICEVOX membaca per kalimat, kalimat pertama cepat terdengar). */
export function splitForVoice(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.replace(/\s+/g, " ").split(/(?<=[。！？!?\n])/)) {
    let s = raw.trim();
    while (s.length > MAX_CHUNK) {
      const cut = Math.max(s.lastIndexOf("、", MAX_CHUNK), s.lastIndexOf(" ", MAX_CHUNK));
      const at = cut > 20 ? cut + 1 : MAX_CHUNK;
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
  /** WAV yang sudah atau sedang diunduh, supaya potongan pendek di tengah kalimat langsung berbunyi. */
  private wavs = new Map<string, Promise<ArrayBuffer>>();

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
    if (speechSupported()) window.speechSynthesis.cancel();
    this.halt();
  }

  dispose() {
    this.stop();
    void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
  }

  private halt() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.level = 0;
    this.onLevel(0);
  }

  private wav(text: string, voice: ServerVoice, speed: number): Promise<ArrayBuffer> {
    const key = `${voice}|${speed}|${text}`;
    const hit = this.wavs.get(key);
    if (hit) return hit;
    const p = fetch(`${BASE}/tts`, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voice, speed }),
    }).then((r) => {
      if (!r.ok) throw new Error(`tts ${r.status}`);
      return r.arrayBuffer();
    });
    p.catch(() => this.wavs.delete(key));
    this.wavs.set(key, p);
    if (this.wavs.size > 60) this.wavs.delete(this.wavs.keys().next().value!);
    return p;
  }

  /** Siapkan audio sebelum gilirannya diputar, satu per satu agar tidak membebani mesin suara. */
  async preload(texts: string[], { voice = "male", speed = 1 }: { voice?: ServerVoice; speed?: number } = {}) {
    for (const text of texts) await this.wav(text, voice, speed).catch(() => undefined);
  }

  private async fetchWav(text: string, voice: ServerVoice, speed: number): Promise<AudioBuffer> {
    const data = await this.wav(text, voice, speed);
    if (!this.ctx) throw new Error("no audio context");
    return this.ctx.decodeAudioData(data.slice(0));
  }

  /** Suara server: mulut digerakkan oleh amplitudo audio yang diputar. "failed" = pakai suara perangkat. */
  async speakServer(
    sentences: string[],
    { voice = "male", speed = 1, onSentence }: { voice?: ServerVoice; speed?: number; onSentence?: (i: number) => void } = {},
  ): Promise<Result> {
    this.stop();
    this.unlock();
    const ctx = this.ctx;
    if (!ctx || !sentences.length) return "failed";
    const my = this.token;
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
    let next: Promise<AudioBuffer> | null = this.fetchWav(sentences[0], voice, speed);
    try {
      for (let i = 0; i < sentences.length; i++) {
        const audio = await next!;
        if (my !== this.token) return "stopped";
        next = i + 1 < sentences.length ? this.fetchWav(sentences[i + 1], voice, speed) : null;
        next?.catch(() => undefined);
        onSentence?.(i);
        await new Promise<void>((resolve) => {
          const src = ctx.createBufferSource();
          src.buffer = audio;
          src.connect(analyser);
          src.onended = () => resolve();
          this.source = src;
          src.start();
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
  speakDevice(text: string, lang: string, rate = 1): Promise<Result> {
    this.stop();
    if (!speechSupported()) return Promise.resolve("failed");
    const my = this.token;
    const synth = window.speechSynthesis;
    const u = new SpeechSynthesisUtterance(text.slice(0, 1200));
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
      const end = (r: Result) => {
        if (my === this.token) this.halt();
        resolve(r);
      };
      u.onstart = () => {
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
