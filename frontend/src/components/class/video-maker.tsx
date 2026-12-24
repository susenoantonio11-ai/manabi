"use client";

/**
 * Membuat video Sensei langsung dari MANABI (docs/82): suara, gerakan dari video dasar, perkiraan biaya, lalu tombol Buat video.
 * Tampil di bawah naskah per bagian. Khusus guru/official/admin. Saldo HeyGen baru terpakai setelah tombol Buat video ditekan.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, AudioLines, CheckCircle2, Clapperboard, Film, Loader2, Mic, PenLine, Sparkles, Upload, UserRound, Video } from "lucide-react";
import { OwnVoice } from "@/components/class/own-voice";
import { api } from "@/lib/api";
import { MIN_BASE, avatarsSchema, makerVoicesSchema, motionBasesSchema, sampleUrl, trackUrl, videoPriceSchema, timeText, parseTime, type ExplainerVideoAdmin, type MakeBody, type MakeChoice, type MakeMode, type MakerAvatars, type MakerVoices, type MotionBase, type VideoPrice } from "@/lib/explainer-videos";

type Tx = (key: string, vars?: Record<string, string | number>) => string;
/** Perkiraan kecepatan bicara Sensei, hanya untuk menghitung kira-kira lamanya. */
const CHARS_PER_MINUTE = 330;
const MODES: MakeMode[] = ["speed", "precision"];
const msg = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

export function VideoMaker({ x, changed, blocked, busy, choice, onChoice, chars, tones, hands, onVoice, onSample, onOwn, onPrepare, onMake, vx }: {
  x: ExplainerVideoAdmin;
  /** Naskah atau gaya di layar belum tersimpan, jadi suaranya belum sesuai. */
  changed: boolean;
  /** Masih ada bagian yang kosong. */
  blocked: boolean;
  busy: string | null;
  choice: MakeChoice;
  onChoice: (c: Partial<MakeChoice>) => void;
  /** Panjang naskah, untuk perkiraan biaya suara. */
  chars: number;
  /** Naskahnya memakai tag nada atau gestur. */
  tones: boolean;
  hands: boolean;
  onVoice: (voice: string | null) => void;
  /** Contoh satu kalimat, sebelum seluruh suara dibuat. */
  onSample: (voice: string) => void;
  onOwn: (sound: Blob) => void;
  /** Simpan naskah dan pasang gayanya tanpa memakai saldo HeyGen. */
  onPrepare: () => void;
  onMake: (body: MakeBody) => void;
  vx: Tx;
}) {
  const mx = (key: string, vars?: Record<string, string | number>) => vx(`make.${key}`, vars);
  const paid = x.maker?.sample?.cost ? x.maker.sample.id : null; // contoh baru selesai: biaya per menitnya sudah terukur
  const [voices, setVoices] = useState<MakerVoices | null>(null);
  useEffect(() => {
    let alive = true;
    api("/admin/explainer-videos/voices", makerVoicesSchema)
      .then((d) => alive && setVoices(d))
      .catch((e) => alive && setVoices({ items: [], char_price: 0, minute: null, note: msg(e, "error") }));
    return () => {
      alive = false;
    };
  }, [paid]);
  // Suara sendiri di HeyGen didahulukan, supaya sama dengan video HeyGen yang lama
  const voice = choice.voice !== undefined ? choice.voice : (voices?.items[0]?.id ?? null);
  /** Dua cara berdampingan: gerakan dari video dasar, atau seluruhnya dibuat HeyGen dalam satu proses. */
  const direct = !x.maker?.repair && !!choice.direct;
  const made = x.maker?.track ?? null;
  const source = choice.source ?? (made?.own ? "upload" : "write");
  /** Suaranya sudah ada di video asal, tinggal memilih gerakannya. */
  const repair = !!x.maker?.repair;
  const own = repair || source !== "write";
  const track = own ? (made?.own ? made : null) : !changed && voices && made && !made.own && made.voice === voice ? made : null;
  const ready = track?.state === "ready" ? track.id : null;
  const making = track?.state === "making";

  const [audio, setAudio] = useState<{ id: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    trackUrl(x.id).then((url) => alive && setAudio({ id: ready, url })).catch(() => alive && setAudio({ id: ready, url: null }));
    return () => {
      alive = false;
    };
  }, [x.id, ready]);

  const picked = voices?.items.find((v) => v.id === voice);
  const sample = picked?.same && x.maker?.sample?.voice === voice ? x.maker.sample : null;
  const heard = sample?.state === "ready" ? sample.id : null;
  const [clip, setClip] = useState<{ id: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!heard) return;
    let alive = true;
    sampleUrl(x.id).then((url) => alive && setClip({ id: heard, url })).catch(() => alive && setClip({ id: heard, url: null }));
    return () => {
      alive = false;
    };
  }, [x.id, heard]);
  const money = (p: { cost: number; unit: string }) => (p.unit === "usd" ? `$${p.cost.toFixed(2)}` : mx("credits", { n: p.cost }));
  // HeyGen tidak menulis harga cara ini, jadi biayanya diukur dari contoh pertama sebelum seluruh naskah dibuat
  const minute = voices?.minute;
  const unheard = !!picked?.same && !minute && !heard;
  const minutes = Math.max(0.1, chars / CHARS_PER_MINUTE);

  const [bases, setBases] = useState<MotionBase[] | string | null>(null);
  useEffect(() => {
    let alive = true;
    api(`/admin/explainer-videos/bases${repair ? `?repair=${x.id}` : ""}`, motionBasesSchema).then((d) => alive && setBases(d)).catch((e) => alive && setBases(msg(e, "error")));
    return () => {
      alive = false;
    };
  }, [repair, x.id]);
  const list = Array.isArray(bases) ? bases : [];
  const good = (b: MotionBase) => (b.good ? b.good[1] - b.good[0] : 0);
  const base = list.find((b) => b.id === choice.base) ?? (repair ? [...list].sort((a, b) => good(b) - good(a))[0] : list[0]);
  const range = base ? (choice.range?.id === base.id ? choice.range : { id: base.id, start: base.good?.[0] ?? 0, end: base.good?.[1] ?? base.duration }) : null;
  const short = !!range && range.end - range.start < MIN_BASE;

  const motion = choice.motion ?? "base";
  const [avatars, setAvatars] = useState<MakerAvatars | null>(null);
  useEffect(() => {
    if (motion !== "avatar" && !direct) return;
    let alive = true;
    api("/admin/explainer-videos/avatars", avatarsSchema)
      .then((d) => alive && setAvatars(d))
      .catch((e) => alive && setAvatars({ items: [], like: null, note: msg(e, "error") }));
    return () => {
      alive = false;
    };
  }, [motion, direct]);
  const like = avatars?.like ?? null;
  const avatar = avatars?.items.find((a) => a.id === choice.avatar) ?? avatars?.items.find((a) => a.id === like?.avatar) ?? avatars?.items[0];
  const byAvatar = direct || motion === "avatar";
  const modes = byAvatar ? (avatar?.modes ?? []) : MODES;
  const mode = byAvatar ? ([choice.avatarMode, like?.mode, "avatar-6" as const].find((m) => m && modes.includes(m)) ?? modes[0]) : choice.mode;
  // Satu proses hanya memakai suara yang mesinnya sama dengan video HeyGen
  const sames = voices?.items.filter((v) => v.same) ?? [];
  const speaker = sames.find((v) => v.id === choice.voice) ?? sames.find((v) => like?.voice && v.id.startsWith(`${like.voice}#`)) ?? sames[0];
  const speakerId = speaker?.id;
  const priceKey = !mode ? null : direct ? (speaker && avatars && !changed && !blocked ? `satu-${mode}-${speaker.id}-${JSON.stringify([x.script, x.maker?.says, x.maker?.style, x.maker?.sheet])}` : null) : ready ? `${ready}-${mode}` : null;
  const [price, setPrice] = useState<{ key: string; data?: VideoPrice; error?: string } | null>(null);
  useEffect(() => {
    if (!priceKey) return;
    let alive = true;
    api(`/admin/explainer-videos/${x.id}/price?mode=${mode}${direct && speakerId ? `&voice=${encodeURIComponent(speakerId)}` : ""}`, videoPriceSchema)
      .then((data) => alive && setPrice({ key: priceKey, data }))
      .catch((e) => alive && setPrice({ key: priceKey, error: msg(e, "error") }));
    return () => {
      alive = false;
    };
  }, [x.id, mode, priceKey, direct, speakerId]);
  const cost = price && price.key === priceKey ? price : null;
  
  // Alasan tombol belum bisa dipakai selalu tertulis
  const costWhy = cost?.data && !cost.data.key_ready ? mx("needKey") : cost?.error ? cost.error : !cost?.data ? mx("counting") : null;
  const why = direct
    ? blocked ? mx("needText") : !voices || !avatars ? vx("waiting") : !speaker ? (voices.note ?? mx("needSame")) : !avatar ? (avatars.note ?? mx("needAvatar")) : changed ? mx("needPrepare") : costWhy
    : blocked && !own ? mx("needText") : !ready ? mx(own ? "needOwn" : "needVoice") : motion === "avatar" && !avatar ? mx("needAvatar") : motion === "base" && !base ? mx("needBase") : motion === "base" && short ? mx("needRange", { n: MIN_BASE }) : costWhy;
  const avatarCards = (
    <div className="exm-bases sct-avatars" role="radiogroup" aria-label={mx("motion.avatar")}>
      {avatars?.items.map((a) => (
        <div key={a.id} className={`exm-base${a.id === avatar?.id ? " is-active" : ""}`} data-testid="exm-avatar">
          <label className="exm-pick">
            <input type="radio" name="exm-avatar" checked={a.id === avatar?.id} onChange={() => onChoice({ avatar: a.id })} />
            <b>{a.name}</b>
          </label>
          {/* eslint-disable-next-line @next/next/no-img-element -- gambar dari akun HeyGen, tautannya bertanda tangan */}
          {a.image && <img src={a.image} alt="" loading="lazy" />}
          {a.id === like?.avatar && <p className="mam-hint" data-testid="exm-like">{mx("likeLast", { t: like.title || a.name })}</p>}
        </div>
      ))}
    </div>
  );

  return (
    <div className="exm" data-testid="exm">
      <h4 className="exm-title">
        <Clapperboard className="size-4" aria-hidden /> {mx(repair ? "repairTitle" : "title")}
      </h4>
      {x.maker?.error && (
        <p className="mam-error" role="alert" data-testid="exm-error">
          <AlertTriangle className="inline size-4" aria-hidden /> {x.maker.error}
        </p>
      )}

      {!repair && (
        <div className="exm-ways exm-routes" role="group" aria-label={mx("routes")}>
          {([[false, Film, "base"], [true, Sparkles, "direct"]] as const).map(([d, Icon, name]) => (
            <button key={name} type="button" aria-pressed={direct === d} className={direct === d ? "is-active" : ""} onClick={() => onChoice({ direct: d })} data-testid={`exm-route-${name}`}>
              <Icon className="size-5" aria-hidden />
              <span>
                <b>{mx(`route.${name}`)}</b>
                <small>{mx(`route.${name}Note`)}</small>
              </span>
            </button>
          ))}
        </div>
      )}

      {direct && (
        <section className="exm-step" aria-labelledby="exm-direct" data-testid="exm-direct">
          <h5 id="exm-direct">
            <span className="exv-no">1</span> {mx("directTitle")}
          </h5>
          <p className="mam-hint">{mx("directHint")}</p>
          {!tones && !hands && !changed && <p className="mam-hint is-warn" data-testid="exm-direct-plain">{mx("directPlain")}</p>}
          {!voices || !avatars ? (
            <p className="mam-note">{vx("waiting")}</p>
          ) : (
            <>
              {speaker && (
                <div className="exm-speaker" role="radiogroup" aria-label={mx("voiceTitle")}>
                  {sames.map((v) => (
                    <label key={v.id} className="exm-pick">
                      <input type="radio" name="exm-speaker" checked={v.id === speaker.id} onChange={() => onChoice({ voice: v.id })} data-testid="exm-speaker" />
                      <b>{mx("voiceSame")}</b>
                      <small>{v.name}</small>
                    </label>
                  ))}
                </div>
              )}
              {avatarCards}
            </>
          )}
        </section>
      )}

      {!direct && <>
      <section className="exm-step" aria-labelledby="exm-voice">
        <h5 id="exm-voice">
          <span className="exv-no">1</span> {mx(repair ? "repairVoice" : "voiceTitle")}
        </h5>
        {repair && <p className="mam-hint">{mx("repairVoiceHint")}</p>}
        {!repair && <div className="exm-ways sct-three" role="group" aria-label={mx("voiceTitle")}>
          {([["write", PenLine], ["upload", Upload], ["record", Mic]] as const).map(([s, Icon]) => (
            <button key={s} type="button" aria-pressed={source === s} className={source === s ? "is-active" : ""} onClick={() => onChoice({ source: s })} data-testid={`exm-source-${s}`}>
              <Icon className="size-4" aria-hidden /> {mx(`source.${s}`)}
            </button>
          ))}
        </div>}
        {!own && <p className="mam-hint">{mx("voiceHint")}</p>}
        {repair ? null : own && source !== "write" ? (
          <OwnVoice key={source} way={source} busy={busy} onSound={onOwn} mx={mx} />
        ) : !voices ? (
          <p className="mam-note">{vx("waiting")}</p>
        ) : (
          <div className="exm-bases" role="radiogroup" aria-label={mx("voiceTitle")}>
            {[...voices.items, { id: null, name: mx("voiceManabiNote"), preview: null }].map((v) => (
              <div key={v.id ?? "manabi"} className={`exm-base${v.id === voice ? " is-active" : ""}`} data-testid={!v.id ? "exm-voice-manabi" : "same" in v && v.same ? "exm-voice-same" : "exm-voice-own"}>
                <label className="exm-pick">
                  <input type="radio" name="exm-voice" checked={v.id === voice} disabled={!!busy || made?.state === "making"} onChange={() => onChoice({ voice: v.id })} />
                  <b>{!v.id ? mx("voiceManabi") : "same" in v && v.same ? mx("voiceSame") : mx("voiceOther")}</b>
                </label>
                <p className="mam-hint">{v.id && "same" in v ? mx(v.same ? "voiceSameNote" : "voiceOtherNote", { v: v.name }) : v.name}</p>
                {v.preview && <audio controls preload="none" src={v.preview} aria-label={mx("voiceSample")} />}
                {v.preview && <p className="mam-hint">{mx("previewNote")}</p>}
              </div>
            ))}
          </div>
        )}
        {!own && voices?.note && <p className="mam-hint is-warn" data-testid="exm-voice-note">{voices.note}</p>}
        {!own && !voice && voices && tones && <p className="mam-hint is-warn" data-testid="exm-tone-note">{mx("toneNote")}</p>}
        {!own && !track && (x.maker?.stale || (changed && made?.state === "ready" && made.voice === voice)) && <p className="mam-hint is-warn" role="status" data-testid="exm-stale">{mx(tones && voice ? "voiceStale" : "voiceChanged")}</p>}
        {!own && picked?.same && !ready && (
          <div className="exm-sample" data-testid="exm-sample">
            <p className="mam-hint">{minute ? mx("sameCost", { n: money(minute), t: money({ ...minute, cost: minute.cost * minutes }) }) : heard ? mx("sameUnknown") : mx("sameFirst")}</p>
            <button type="button" className={unheard ? "dk-btn" : "mam-btn"} disabled={!!busy || blocked || sample?.state === "making" || making} onClick={() => voice && onSample(voice)} data-testid="exm-sample-make">
              {busy === "sample" || sample?.state === "making" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <AudioLines className="size-4" aria-hidden />} {mx(sample?.state === "making" ? "sampleMaking" : heard ? "sampleAgain" : "sampleMake")}
            </button>
            {clip && heard === clip.id && (clip.url ? <audio controls preload="metadata" src={clip.url} aria-label={mx("voiceSample")} data-testid="exm-sample-audio" /> : <p className="mam-error" role="alert">{mx("voiceMissing")}</p>)}
            {heard && (sample?.old || changed) && <p className="mam-hint is-warn" data-testid="exm-sample-old">{mx("sampleOld")}</p>}
            {sample?.cost && <p className="mam-hint">{mx("sampleCost", { n: money(sample.cost) })}</p>}
            {sample?.state === "failed" && <p className="mam-error" role="alert">{sample.error}</p>}
          </div>
        )}
        {!own && voice && !picked?.same && !ready && <p className="mam-hint" data-testid="exm-voice-cost">{mx("voiceCost", { n: `$${Math.max(0.01, chars * (voices?.char_price ?? 0)).toFixed(2)}`, c: chars })}</p>}
        {audio && ready === audio.id && !audio.url && <p className="mam-error" role="alert">{mx("voiceMissing")}</p>}
        {audio?.url && ready === audio.id && <audio controls preload="metadata" src={audio.url} aria-label={mx("voiceTitle")} data-testid="exm-audio" />}
        {making && (
          <p className="exs-audio" role="status">
            <Loader2 className="size-4 animate-spin" aria-hidden /> {mx("voiceMaking", { a: track.done, b: track.total })}
          </p>
        )}
        {track?.state === "failed" && <p className="mam-error" role="alert">{track.error}</p>}
        {own && ready && track && <p className="exs-audio"><CheckCircle2 className="size-4" aria-hidden /> {mx("voiceReady", { t: timeText(track.seconds ?? 0) })}</p>}
        {!own && <div className="exs-actions">
          <button type="button" className={ready ? "mam-btn" : "dk-btn"} onClick={() => onVoice(voice)} disabled={!!busy || blocked || !voices || made?.state === "making" || !!ready || unheard || sample?.state === "making"} data-testid="exm-voice-make">
            {busy === "voice" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : ready ? <CheckCircle2 className="size-4" aria-hidden /> : <AudioLines className="size-4" aria-hidden />} {ready ? mx("voiceReady", { t: timeText(track?.seconds ?? 0) }) : mx("voiceMake")}
          </button>
        </div>}
      </section>

      <section className="exm-step" aria-labelledby="exm-base">
        <h5 id="exm-base">
          <span className="exv-no">2</span> {mx("baseTitle")}
        </h5>
        <div className="exm-ways" role="group" aria-label={mx("baseTitle")}>
          {([["base", Film], ["avatar", UserRound]] as const).map(([m, Icon]) => (
            <button key={m} type="button" aria-pressed={motion === m} className={motion === m ? "is-active" : ""} onClick={() => onChoice({ motion: m })} data-testid={`exm-motion-${m}`}>
              <Icon className="size-4" aria-hidden /> {mx(`motion.${m}`)}
            </button>
          ))}
        </div>
        <p className="mam-hint">{mx(motion === "avatar" ? "avatarHint" : repair ? "repairBase" : "baseHint")}</p>
        {motion === "base" && base && !base.good && repair && <p className="mam-hint is-warn" data-testid="exm-unread">{mx("repairUnread")}</p>}
        {motion === "avatar" && repair && <p className="mam-hint is-warn">{mx("repairAvatar")}</p>}
        {motion === "base" && hands && <p className="mam-hint is-warn" data-testid="exm-hand-note">{mx("handNote")}</p>}
        {motion === "avatar" ? (
          !avatars ? (
            <p className="mam-note">{vx("waiting")}</p>
          ) : (
            <>
              {avatars.note && <p className="mam-hint is-warn" data-testid="exm-avatar-note">{avatars.note}</p>}
              {avatarCards}
            </>
          )
        ) : bases === null ? (
          <p className="mam-note">{vx("waiting")}</p>
        ) : typeof bases === "string" ? (
          <p className="mam-error">{bases}</p>
        ) : !list.length ? (
          <p className="mam-note" data-testid="exm-no-base">{mx("baseEmpty")}</p>
        ) : (
          <div className="exm-bases" role="radiogroup" aria-label={mx("baseTitle")}>
            {list.map((b) => (
              <BaseCard key={b.id} b={b} active={b.id === base?.id} range={b.id === base?.id ? range : null} onPick={() => onChoice({ base: b.id })} onRange={(start, end) => onChoice({ base: b.id, range: { id: b.id, start, end } })} mx={mx} />
            ))}
          </div>
        )}
      </section>

      </>}

      <section className="exm-step" aria-labelledby="exm-cost">
        <h5 id="exm-cost">
          <span className="exv-no">{direct ? 2 : 3}</span> {mx("costTitle")}
        </h5>
        <fieldset className="mam-mode">
          <legend>{mx(byAvatar ? "avatarModeTitle" : "modeTitle")}</legend>
          {modes.map((m) => (
            <label key={m}>
              <input type="radio" name="exm-mode" checked={mode === m} onChange={() => onChoice(byAvatar ? { avatarMode: m } : { mode: m })} data-testid={`exm-mode-${m}`} /> {mx(`modes.${m}`)}
            </label>
          ))}
        </fieldset>
        {cost?.data && (
          <p className="exm-cost" data-testid="exm-cost">
            <b>{money(cost.data)}</b> {mx("costFor", { t: timeText(cost.data.seconds) })} {cost.data.balance && mx("balance", { n: cost.data.balance })}
            <small>{mx(cost.data.official ? "official" : "fromList")}</small>
            {direct && <small>{mx("directCost")}</small>}
            {cost.data.note && <small>{cost.data.note}</small>}
          </p>
        )}
        {why && (
          <p className="mam-hint is-warn" data-testid="exm-why">
            {why} {cost?.data && !cost.data.key_ready && (direct || ready) && <Link href="/settings#heygen">{mx("openSettings")}</Link>}
          </p>
        )}
        <div className="exs-actions">
          {direct && changed && (
            <button type="button" className="dk-btn" disabled={!!busy || blocked} onClick={onPrepare} data-testid="exm-prepare">
              {busy === "prepare" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <CheckCircle2 className="size-4" aria-hidden />} {mx(busy === "prepare" ? "preparing" : "prepare")}
            </button>
          )}
          <button type="button" className={direct && changed ? "mam-btn" : "dk-btn"} disabled={!!busy || !!why} onClick={() => {
              if (direct) return avatar && speaker && mode && cost?.data?.mark && onMake({ direct: true, avatar_id: avatar.id, voice: speaker.id, mode, track: cost.data.mark });
              if (!ready || !mode) return;
              if (motion === "avatar") return avatar && onMake({ avatar_id: avatar.id, mode, track: ready });
              if (range) onMake({ base_id: range.id, start: range.start, end: range.end, mode, track: ready });
            }} data-testid="exm-make">
            {busy === "make" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Video className="size-4" aria-hidden />} {cost?.data && !why ? mx("makeFor", { n: money(cost.data) }) : mx("make")}
          </button>
        </div>
        <p className="mam-hint">{mx("makeHint")}</p>
      </section>
    </div>
  );
}

/** Satu video dasar. Rentang detik yang gerakannya bagus bisa dipilih, sisanya tidak dipakai. */
function BaseCard({ b, active, range, onPick, onRange, mx }: { b: MotionBase; active: boolean; range: { start: number; end: number } | null; onPick: () => void; onRange: (start: number, end: number) => void; mx: Tx }) {
  const ref = useRef<HTMLVideoElement>(null);
  const now = () => Math.round((ref.current?.currentTime ?? 0) * 10) / 10;
  const field = (label: string, value: number, set: (t: number) => void, id: string) => (
    <div className="exm-time">
      <label>
        <span>{label}</span>
        <input
          key={value}
          className="exv-time"
          inputMode="decimal"
          defaultValue={timeText(value)}
          onBlur={(e) => {
            const t = parseTime(e.target.value);
            if (t === null) e.target.value = timeText(value);
            else set(Math.min(b.duration, t));
          }}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          data-testid={`exm-${id}`}
        />
      </label>
      <button type="button" className="mam-btn" onClick={() => set(now())}>
        {mx("useNow")}
      </button>
    </div>
  );
  return (
    <div className={`exm-base${active ? " is-active" : ""}`} data-testid="exm-base">
      <label className="exm-pick">
        <input type="radio" name="exm-base" checked={active} onChange={onPick} />
        <b lang="ja">{b.title}</b>
        <small>{timeText(b.duration)}</small>
      </label>
      <video ref={ref} src={b.url} controls playsInline preload="metadata" aria-label={b.title} />
      {b.good && (
        <p className="mam-hint" data-testid="exm-good">
          {mx("good", { a: timeText(b.good[0]), b: timeText(b.good[1]) })}
        </p>
      )}
      {active && range && (
        <div className="exm-range">
          {field(mx("from"), range.start, (t) => onRange(t, range.end), "from")}
          {field(mx("to"), range.end, (t) => onRange(range.start, t), "to")}
        </div>
      )}
    </div>
  );
}
