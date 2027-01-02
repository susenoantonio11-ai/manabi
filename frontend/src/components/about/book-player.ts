/**
 * Pemutar buku kurikulum (docs/139), dipindahkan dari versi digital bukunya. Satu pemutar untuk satu bagian yang sedang terbuka: suara
 * per kalimat, video goresan, menulis di layar, dan soal di halaman. Halamannya berada di shadow root, jadi gaya situs dan gaya buku
 * tidak saling mengubah.
 */
type Clip = [start: number, length: number];
export type BookPart = {
  html: string;
  symbols: string;
  /** Hari yang suaranya diputar tombol utama, 0 = bagian tanpa pelajaran. */
  day: number;
  /** Huruf yang goresannya diputar tombol utama, misalnya "2:z:5-9". */
  strokes: string | null;
  words: [text: string, meaning: string, clip: string][];
  /** Detik setiap ucapan di dalam berkas suara. j = Jepang, i = Indonesia. */
  sound: Record<string, Partial<Record<"i" | "j", Record<string, Clip>>>>;
};
export type PlayerNote = "missing" | "failed" | "blocked" | "stuck" | null;
export type MainAction = "strokes" | "letters" | "talk" | "text" | null;
type Video = HTMLElement & { _at?: number };
type Strokes = { paths: SVGPathElement[]; lengths: number[]; steps: Clip[]; total: number; pen: SVGCircleElement };

// WAV kosong untuk membuka izin suara di ponsel pada sentuhan pertama
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const all = <T extends Element>(root: ParentNode, q: string) => [...root.querySelectorAll<T>(q)];

export function mainAction(part: BookPart): MainAction {
  if (!part.day) return null;
  if (part.strokes) return part.strokes.split(":").length === 3 ? "strokes" : "letters";
  if (part.sound[part.day] && /data-baca data-seq="[^"]*,/.test(part.html)) return "text"; // bacaan utama buku 読解 (docs/161)
  return Object.keys(part.sound[part.day]?.j ?? {}).some((k) => k[0] === "d") || (part.sound[part.day] && /data-seq="[^"]*,/.test(part.html)) ? "talk" : null;
}

export class BookPlayer {
  private run = 0;
  private slow = false;
  private unlocked = false;
  private film: { box: Video; end: (done: boolean) => void } | null = null;
  private frame = 0;
  private strokes = new WeakMap<Video, Strokes>();
  private pen: { canvas: HTMLCanvasElement; x: number; y: number } | null = null;
  private off = new AbortController();

  constructor(
    private root: ShadowRoot,
    private part: BookPart,
    private audio: HTMLAudioElement,
    private load: (file: string) => Promise<string>,
    private on: { playing: (v: boolean) => void; note: (n: PlayerNote) => void },
  ) {
    const o = { signal: this.off.signal };
    root.addEventListener("click", (e) => this.click(e as MouseEvent), o);
    root.addEventListener("keydown", (e) => this.key(e as KeyboardEvent), o);
    root.addEventListener("input", (e) => this.seek(e), o);
    root.addEventListener("pointerdown", (e) => this.penDown(e as PointerEvent), o);
    root.addEventListener("pointermove", (e) => this.penMove(e as PointerEvent), o);
    for (const x of ["pointerup", "pointercancel"]) root.addEventListener(x, () => (this.pen = null), o);
    document.addEventListener("pointerdown", () => this.unlock(), { ...o, once: true, capture: true });
    if (part.day) for (const k of ["j", "i"] as const) if (part.sound[part.day]?.[k]) load(k + part.day).catch(() => undefined);
  }

  destroy() {
    this.stop();
    this.off.abort();
  }

  private unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    this.audio.src = SILENCE;
    delete this.audio.dataset.file;
    this.audio.play().catch(() => undefined);
  }

  setSlow(v: boolean) {
    this.slow = v;
    this.audio.playbackRate = v ? 0.7 : 1;
  }

  stop() {
    this.run++;
    this.audio.pause();
    this.unmark();
    this.endFilm(false);
    this.on.playing(false);
  }

  private unmark() {
    all(this.root, ".on").forEach((e) => e.classList.remove("on"));
  }

  /** Satu ucapan, misalnya "16:v3". true = selesai sampai akhir. */
  async say(ref: string, el?: Element | null): Promise<boolean> {
    this.stop();
    return this.clip(ref, el ?? null, this.run);
  }

  private async clip(ref: string, el: Element | null, run: number): Promise<boolean> {
    const [day, id] = ref.split(":");
    const sound = this.part.sound[day] ?? {};
    const lang = sound.j?.[id] ? "j" : "i";
    const at = sound[lang]?.[id];
    if (!at) {
      this.on.note("missing");
      return false;
    }
    const file = lang + day;
    let url: string;
    try {
      url = await this.load(file);
    } catch {
      if (run === this.run) this.on.note("failed");
      return false;
    }
    if (run !== this.run) return false;
    this.unmark();
    el?.classList.add("on");
    this.on.note(null);
    const a = this.audio;
    if (a.dataset.file !== file) {
      a.src = url;
      a.dataset.file = file;
      await new Promise<void>((r) => {
        if (a.readyState > 0) r();
        else a.onloadedmetadata = a.onerror = () => r();
      });
    }
    if (run !== this.run) return false;
    a.currentTime = at[0];
    a.playbackRate = this.slow ? 0.7 : 1;
    try {
      await a.play();
    } catch (e) {
      if (run === this.run && (e as Error).name !== "AbortError") this.on.note("blocked");
      return false;
    }
    const end = at[0] + at[1] + 0.06;
    let last = -1;
    let still = 0;
    while (run === this.run && a.currentTime < end && !a.ended) {
      await wait(25);
      if (a.currentTime !== last) {
        still = 0;
        last = a.currentTime;
      } else if (++still > 240) {
        this.on.note("stuck");
        break;
      }
    }
    if (run !== this.run) return false;
    a.pause();
    el?.classList.remove("on");
    return true;
  }

  /** Berurutan: "16:v" semua kata hari 16, "2:z:5-9" huruf ke-5 sampai ke-9. withFilm = video goresannya ikut diputar. */
  async sequence(seq: string, withFilm = false, button?: Element) {
    this.stop();
    const run = this.run;
    if (seq.includes(",") || !/^\d+:[a-z](:|$)/.test(seq)) return this.list(seq.split(","), run, button);
    const [day, kind, range] = seq.split(":");
    const [from, to] = range ? range.split("-").map(Number) : [0, Infinity];
    const nth = (k: string) => Number(k.slice(1));
    const ids = Object.keys(this.part.sound[day]?.j ?? {})
      .filter((k) => k[0] === kind && nth(k) >= from && nth(k) <= to)
      .sort((a, b) => nth(a) - nth(b));
    if (!ids.length) return this.on.note("missing");
    this.on.playing(true);
    button?.classList.add("on");
    for (const id of ids) {
      const ref = `${day}:${id}`;
      const film = withFilm ? this.root.querySelector<Video>(`.vid[data-v="${ref}"]`) : null;
      if (film) {
        film.scrollIntoView({ block: "center" });
        if (!(await this.clip(ref, null, run)) || !(await this.playFilm(film)) || run !== this.run) break;
      }
      const el = this.root.querySelector(`#buku [data-a="${ref}"]:not([data-diam])`);
      if (kind === "d" && id === ids[0]) el?.scrollIntoView({ block: "center" });
      if (!(await this.clip(ref, el ?? button ?? null, run))) break;
      await wait(kind === "d" || kind === "l" ? 320 : 480);
      if (run !== this.run) return;
    }
    if (run === this.run) this.stop();
  }

  /** Daftar ucapan yang tertulis di tombolnya, dipakai buku tata bahasa (docs/144): "1:ja1,1:jb2". */
  private async list(refs: string[], run: number, button?: Element) {
    this.on.playing(true);
    button?.classList.add("on");
    for (const ref of refs) {
      if (ref[0] === "-") {
        if (!(await this.turn(ref.slice(1), run))) break;
        continue;
      }
      const el = this.root.querySelector(`.dlg .t[data-a="${ref}"], .pb .t[data-a="${ref}"], .ut:not(.nf) .t[data-a="${ref}"], .bl .t[data-a="${ref}"], .nk .t[data-a="${ref}"]`);
      if (!(await this.clip(ref, el ?? button ?? null, run))) break;
      await wait(320);
      if (run !== this.run) return;
    }
    if (run === this.run) this.stop();
  }

  /** Giliran siswa di main peran buku 会話 (docs/248), "-1:k44": barisnya menyala tanpa suara, sedikit lebih lama dari ucapan aslinya. */
  private async turn(ref: string, run: number): Promise<boolean> {
    const [day, id] = ref.split(":");
    const at = this.part.sound[day]?.j?.[id];
    this.unmark();
    this.root.querySelector(`[data-j="${ref}"]`)?.classList.add("on");
    await wait(Math.max(2200, (at?.[1] ?? 0) * 1700 + 700));
    return run === this.run;
  }

  main() {
    const lists = all<HTMLElement>(this.root, "[data-seq]").filter((b) => b.dataset.seq!.includes(","));
    const talk = lists.find((b) => b.closest(".blk, .pg")?.querySelector(".dlg")) ?? lists[0];
    if (talk) {
      (talk.hidden ? (talk.nextElementSibling ?? talk) : talk).scrollIntoView({ block: "center" });
      return this.sequence(talk.dataset.seq!, false, talk);
    }
    const kind = mainAction(this.part);
    if (kind === "talk") return this.sequence(`${this.part.day}:d`);
    if (kind && kind !== "text") return this.sequence(this.part.strokes!, true);
  }

  // ---------- video goresan: garis digambar menurut waktu, jadi bisa diputar, dijeda, dan digeser ----------
  private ready(v: Video): Strokes {
    const known = this.strokes.get(v);
    if (known) return known;
    const svg = v.querySelector("svg")!;
    const paths = all<SVGPathElement>(svg, "path");
    const lengths = paths.map((p) => p.getTotalLength());
    let t = 0;
    const steps = lengths.map((l): Clip => {
      const d = 350 + l * 9;
      const a = t;
      t += d + 260;
      return [a, d];
    });
    const pen = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    pen.setAttribute("class", "pena");
    pen.setAttribute("r", "5.5");
    svg.append(pen);
    const s = { paths, lengths, steps, total: t - 260, pen };
    this.strokes.set(v, s);
    return s;
  }

  private draw(v: Video, f: number) {
    const s = this.ready(v);
    const t = f * s.total;
    let k = -1;
    let part = 0;
    s.paths.forEach((p, i) => {
      const [a, d] = s.steps[i];
      const x = Math.min(1, Math.max(0, (t - a) / d));
      p.style.strokeDasharray = x >= 1 ? "" : "1 1";
      p.style.strokeDashoffset = x >= 1 ? "" : String(1 - x);
      p.style.visibility = x > 0 ? "" : "hidden";
      if (t >= a) {
        k = i;
        part = x;
      }
    });
    if (f >= 1 || k < 0) s.pen.style.display = "none";
    else {
      const o = s.paths[k].getPointAtLength(s.lengths[k] * part);
      s.pen.style.display = "";
      s.pen.setAttribute("cx", String(o.x));
      s.pen.setAttribute("cy", String(o.y));
    }
    v.querySelector("input")!.value = String(f * 1000);
    v._at = f;
  }

  private endFilm(done: boolean) {
    if (!this.film) return;
    cancelAnimationFrame(this.frame);
    const { box, end } = this.film;
    this.film = null;
    box.classList.remove("main");
    end(done);
  }

  private playFilm(v: Video, from?: number): Promise<boolean> {
    return new Promise((end) => {
      this.endFilm(false);
      this.film = { box: v, end };
      v.classList.add("main");
      const { total } = this.ready(v);
      let f = from === undefined || from >= 1 ? 0 : from;
      let last = performance.now();
      const step = (now: number) => {
        if (this.film?.box !== v) return;
        f = Math.min(1, f + ((now - last) * (this.slow ? 0.5 : 1)) / total);
        last = now;
        this.draw(v, f);
        if (f < 1) this.frame = requestAnimationFrame(step);
        else this.endFilm(true);
      };
      this.frame = requestAnimationFrame(step);
    });
  }

  private seek(e: Event) {
    const input = e.target as HTMLInputElement;
    const v = input.closest<Video>(".vid");
    if (!v) return;
    const f = Number(input.value) / 1000;
    this.endFilm(false);
    this.draw(v, f);
  }

  // ---------- tombol di halaman ----------
  private key(e: KeyboardEvent) {
    const a = (e.target as Element).closest<HTMLElement>("span[data-a],p[data-a],h2[data-a],[role=button][data-seq],[role=button][data-o]");
    if (!a || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    a.click();
  }

  private click(e: MouseEvent) {
    const on = <T extends HTMLElement = HTMLElement>(q: string) => (e.target as Element).closest<T>(q);
    const seq = on("[data-seq]");
    if (seq) return void this.sequence(seq.dataset.seq!, false, seq);

    const play = on(".vp");
    if (play) {
      const v = play.closest<Video>(".vid")!;
      const wasPlaying = this.film?.box === v;
      const from = v._at;
      this.stop();
      if (wasPlaying) return;
      void this.playFilm(v, from);
      return void this.clip(v.dataset.v!, null, this.run);
    }

    const write = on(".tulis");
    if (write) {
      const active = write.closest(".pg")!.querySelector(".lembar")!.classList.toggle("aktif");
      write.setAttribute("aria-pressed", String(active));
      write.textContent = active ? "Selesai menulis" : "Tulis di layar";
      return;
    }
    const wipe = on(".hapus");
    if (wipe) {
      const c = wipe.closest(".pg")!.querySelector("canvas")!;
      c.width = c.width;
      delete c.dataset.ready;
      return;
    }

    const say = on("[data-a]");
    if (say && !on("a")) {
      const svg = say.dataset.gores !== undefined ? say.querySelector("svg") : null;
      if (svg) {
        svg.classList.remove("jalan");
        void svg.getBoundingClientRect(); // animasi goresan dimulai lagi dari awal
        svg.classList.add("jalan");
      }
      return void this.say(say.dataset.a!, say);
    }
    if (!this.mark(on) && !this.choice(on)) this.answer(on);
  }

  /** Soal mendengar di buku 会話 (docs/248). Hanya jawaban pertama yang dihitung, pembahasannya ada di halaman kuncinya. */
  private mark(on: (q: string) => HTMLElement | null): boolean {
    const o = on("[data-o]");
    const box = o?.closest<HTMLElement>("[data-k]");
    if (!o || !box) return false;
    if (!box.classList.contains("sdh")) {
      box.classList.add("sdh");
      if (o.dataset.o !== box.dataset.k) o.classList.add("slh");
      all<HTMLElement>(box, "[data-o]").forEach((x) => x.dataset.o === box.dataset.k && x.classList.add("bnr"));
    }
    return true;
  }

  /** Soal pilihan di buku tata bahasa. Skornya dari jawaban pertama, pembahasannya terbuka setelah benar. */
  private first = new Map<string, boolean>();
  private choice(on: (q: string) => HTMLElement | null): boolean {
    const b = on(".pil button");
    if (!b) return false;
    const box = b.closest<HTMLElement>(".pil")!;
    const right = b.dataset.n === box.dataset.kunci;
    all(box, "button").forEach((x) => x.classList.remove("salah"));
    b.classList.add(right ? "benar" : "salah");
    const id = box.dataset.soal;
    if (id === undefined) return true;
    if (!this.first.has(id)) this.first.set(id, right);
    const why = box.parentElement!.querySelector<HTMLElement>(".jw");
    if (right && why) {
      why.hidden = false;
      const said = why.querySelector("strong");
      if (said) said.textContent = "Benar.";
    }
    const done = [...this.first.values()];
    const score = this.root.querySelector<HTMLElement>(".skor[data-t]");
    if (score) score.textContent = `Benar ${done.filter(Boolean).length} dari ${done.length === Number(score.dataset.t) ? done.length : `${done.length} yang dijawab`}`;
    return true;
  }

  private answer(on: (q: string) => HTMLElement | null) {
    const three = on(".op3 button");
    if (three) {
      const right = three.dataset.ok === "1";
      all(three.parentElement!, "button").forEach((b) => b.classList.remove("salah", "benar"));
      three.classList.add(right ? "benar" : "salah");
      const blank = three.closest(".s4")?.querySelector(".kt0");
      if (blank) blank.replaceChildren(...(right ? [...three.childNodes].map((n) => n.cloneNode(true)) : []));
      const sound = three.closest<HTMLElement>("[data-bunyi]");
      if (sound && right) void this.say(sound.dataset.bunyi!);
      return;
    }
    const find = on(".cari button");
    if (find) return void find.classList.toggle(find.textContent === find.parentElement!.dataset.x ? "benar" : "salah");

    const tile = on(".ac button") as HTMLButtonElement | null;
    if (tile) {
      const task = tile.closest<HTMLElement>(".s5")!;
      const cells = all<HTMLElement>(task, ".kos i");
      const free = cells.find((c) => !c.textContent);
      if (!free) return;
      free.replaceChildren(...[...tile.childNodes].map((n) => n.cloneNode(true)));
      free.dataset.from = String(all(task, ".ac button").indexOf(tile));
      tile.disabled = true;
      if (cells.every((c) => c.textContent)) task.classList.add(cells.map((c) => c.textContent).join("|") === task.dataset.w ? "betul" : "keliru");
      return;
    }
    const cell = on(".s5 .kos i");
    if (cell) {
      const task = cell.closest(".s5")!;
      if (cell.dataset.from === undefined) return;
      all<HTMLButtonElement>(task, ".ac button")[Number(cell.dataset.from)].disabled = false;
      delete cell.dataset.from;
      cell.textContent = "";
      task.classList.remove("betul", "keliru");
      return;
    }
    const option = on(".op button");
    if (option) {
      all(option.parentElement!, "button").forEach((b) => b.classList.remove("salah"));
      option.classList.add(option.dataset.ok === "1" ? "benar" : "salah");
      if (option.dataset.bunyi) void this.say(option.dataset.bunyi);
    }
  }

  // ---------- menulis di lembar latihan dengan jari, pena, atau tetikus ----------
  private point(c: HTMLCanvasElement, e: PointerEvent) {
    const r = c.getBoundingClientRect();
    return { canvas: c, x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private penDown(e: PointerEvent) {
    const c = e.target;
    if (!(c instanceof HTMLCanvasElement)) return;
    if (!c.dataset.ready) {
      const r = c.getBoundingClientRect();
      const d = window.devicePixelRatio || 1;
      c.width = r.width * d;
      c.height = r.height * d;
      c.dataset.ready = "1";
      const x = c.getContext("2d")!;
      x.scale(d, d);
      x.lineWidth = window.innerWidth < 700 ? 6 : 4.5;
      x.lineCap = x.lineJoin = "round";
    }
    c.setPointerCapture(e.pointerId);
    this.pen = this.point(c, e);
    e.preventDefault();
  }

  private penMove(e: PointerEvent) {
    if (!this.pen) return;
    const to = this.point(this.pen.canvas, e);
    const x = this.pen.canvas.getContext("2d")!;
    x.beginPath();
    x.moveTo(this.pen.x, this.pen.y);
    x.lineTo(to.x, to.y);
    x.stroke();
    this.pen = to;
  }
}
