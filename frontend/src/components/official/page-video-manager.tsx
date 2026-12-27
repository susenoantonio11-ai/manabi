"use client";

/**
 * Kelola Video (docs/106): akun official mengganti video di semua halaman yang punya video. Video baru langsung tayang,
 * versi lama tetap tersimpan dan bisa dipakai lagi. Video pembahasan Sensei hanya didaftar di sini, diaturnya tetap di
 * Add Material supaya papan, subtitle, dan persetujuannya tidak terlewati.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Image as ImageIcon, Play, RotateCcw, Trash2, Upload } from "lucide-react";
import { CLASSROOM_CLIP, EXAM_CLIP, EXAM_VIDEO, OPENING_VIDEO } from "@/components/landing/home-data";
import { ApiError, api } from "@/lib/api";
import { SMART_CLASSROOM_GUIDE } from "@/lib/brand-assets";
import { INTL_LOCALE, useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { CLASS_GUIDES, checkVideo, clock, pageVideoAdminSchema, posterOf, publishPageVideo, senseiVideosSchema, type BadVideo, type PageVideoAdmin, type SenseiVideoItem, type VideoSlot } from "@/lib/page-videos";
import { VIDEO_MAX_MB } from "@/lib/upload-types";
import "./page-video-manager.css";

const DEFAULTS: Partial<Record<VideoSlot, { url: string; poster: string }>> = {
  "home-film": { url: OPENING_VIDEO.src, poster: "/home/opening.webp" },
  "home-classroom": { url: CLASSROOM_CLIP.src, poster: CLASSROOM_CLIP.poster },
  "exam-promo": { url: "/exam/promo/ruang-id.mp4", poster: "/exam/promo/ruang-id.webp" },
  "home-exam": { url: EXAM_CLIP.src, poster: EXAM_CLIP.poster },
  "jlpt-demo": { url: EXAM_VIDEO.src, poster: EXAM_VIDEO.poster },
  "jft-demo": { url: EXAM_VIDEO.src, poster: EXAM_VIDEO.poster },
  "class-guide": { url: SMART_CLASSROOM_GUIDE.src, poster: SMART_CLASSROOM_GUIDE.poster },
};
const ADD_SENSEI = "/course/add-material?program=jlpt&section=explainer";
type Tx = (key: string, vars?: Record<string, string | number>) => string;
type Watching = { url: string; name: string };

export function PageVideoManager() {
  const { t } = useI18n();
  const tx = useCallback<Tx>((key, vars) => t(`pageVideos.${key}` as I18nKey, vars), [t]);
  const [items, setItems] = useState<PageVideoAdmin[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [upload, setUpload] = useState<VideoSlot | null>(null);
  const [watching, setWatching] = useState<Watching | null>(null);

  const load = useCallback(
    () =>
      api("/admin/site/videos", pageVideoAdminSchema.array())
        .then((r) => {
          setItems(r);
          setError(null);
        })
        .catch((e) => setError(e instanceof ApiError ? e.message : tx("loadFailed"))),
    [tx],
  );
  useEffect(() => {
    void load();
  }, [load]);

  if (!items)
    return error ? (
      <p role="alert" className="pvm-alert">
        {error}{" "}
        <button type="button" className="mcl-text-btn" onClick={() => void load()}>
          {tx("retry")}
        </button>
      </p>
    ) : (
      <div className="pvm-skel" aria-busy />
    );

  const slotProps = (slot: VideoSlot) => ({
    slot,
    tx,
    videos: items.filter((x) => x.slot === slot),
    onUpload: () => {
      setDone(null);
      setUpload(slot);
    },
    onWatch: setWatching,
    onChanged: load,
  });
  return (
    <div className="pvm mcl-scope" data-testid="page-videos">
      {done && (
        <p role="status" className="pvm-done" data-testid="pv-done">
          {done}
        </p>
      )}
      <section aria-labelledby="pvm-pages">
        <h2 id="pvm-pages">{tx("pages")}</h2>
        <div className="pvm-main">
          <SlotCard {...slotProps("home-film")} href="/" />
          <SlotCard {...slotProps("home-classroom")} href="/#jam1" />
          <SlotCard {...slotProps("home-exam")} href="/#jam5" />
          <SlotCard {...slotProps("jlpt-demo")} href="/course/jlpt" />
          <SlotCard {...slotProps("jft-demo")} href="/course/jft" />
          <SlotCard {...slotProps("classroom-promo")} href="/smart-classroom" />
          <SlotCard {...slotProps("exam-promo")} href="/exam" />
          <SlotCard {...slotProps("class-guide")} href="/course/introduce-to-japanese/class" />
        </div>
      </section>
      <section aria-labelledby="pvm-class">
        <h2 id="pvm-class">{tx("perClass")}</h2>
        <p>{tx("perClassDesc")}</p>
        <div className="pvm-classes">
          {CLASS_GUIDES.map((c) => (
            <SlotCard key={c.slot} {...slotProps(c.slot)} href={c.href} small />
          ))}
        </div>
      </section>
      <SenseiVideos tx={tx} />
      {upload && (
        <UploadDialog
          key={upload}
          slot={upload}
          tx={tx}
          onClose={() => setUpload(null)}
          onDone={() => {
            setDone(tx("done", { name: tx(`slot.${upload}`) }));
            setUpload(null);
            void load();
          }}
        />
      )}
      {watching && (
        <Modal label={watching.name} close={tx("cancel")} onClose={() => setWatching(null)}>
          <video src={watching.url} controls autoPlay playsInline data-testid="pv-watch" />
        </Modal>
      )}
    </div>
  );
}

type SlotProps = { slot: VideoSlot; tx: Tx; videos: PageVideoAdmin[]; href: string; small?: boolean; onUpload: () => void; onWatch: (w: Watching) => void; onChanged: () => Promise<void> };

/** Satu tempat video: yang tayang sekarang, tombol ganti, dan video tersimpan. */
function SlotCard({ slot, tx, videos, href, small, onUpload, onWatch, onChanged }: SlotProps) {
  const { locale } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sure, setSure] = useState<string | null>(null);
  const fmt = new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const live = videos.find((x) => x.active) ?? null;
  const saved = videos.filter((x) => !x.active);
  const shown = live ?? DEFAULTS[slot] ?? null;
  const name = tx(`slot.${slot}`);

  const act = async (path: string, method: "POST" | "DELETE") => {
    setBusy(true);
    setError(null);
    try {
      await api(`/admin/site/videos/${path}`, null, { method });
      setSure(null);
      await onChanged();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : tx("failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className={`mcl-card pvm-card${small ? " is-small" : ""}`} data-testid={`pv-slot-${slot}`} aria-busy={busy}>
      {shown && (
        <button type="button" className="pvm-thumb" onClick={() => onWatch({ url: shown.url, name })} aria-label={`${tx("watch")}: ${name}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- sampul dari /public atau alamat bertanda tangan */}
          <img src={shown.poster} alt="" />
          <Play aria-hidden />
          {live && <span>{clock(live.duration)}</span>}
        </button>
      )}
      <div className="pvm-body">
        <h3>{name}</h3>
        <p data-testid="pv-state">
          {live ? (
            <>
              <b>{tx("live", { name: live.filename })}</b> · {live.width} x {live.height} · {fmt.format(new Date(live.created_at))}
            </>
          ) : (
            tx(small ? "follows" : shown ? "default" : "none")
          )}
        </p>
        {!small && <p>{tx(`hint.${slot}`)}</p>}
        <div className="pvm-actions">
          <button type="button" className="mcl-primary-btn" onClick={onUpload} disabled={busy} data-testid="pv-replace">
            <Upload className="size-4" aria-hidden /> {tx(shown && (live || !small) ? "replace" : "add")}
          </button>
          {live && (
            <button type="button" className="mcl-outline-btn" onClick={() => void act(`slot/${slot}`, "DELETE")} disabled={busy} data-testid="pv-reset">
              <RotateCcw className="size-4" aria-hidden /> {tx(small ? "resetClass" : "reset")}
            </button>
          )}
          <Link href={href} className="mcl-text-btn">
            {tx("open")} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        {error && (
          <p role="alert" className="pvm-alert">
            {error}
          </p>
        )}
        {saved.length > 0 && (
          <details data-testid="pv-saved">
            <summary>{tx("saved", { n: saved.length })}</summary>
            <ul>
              {saved.map((x) => (
                <li key={x.id}>
                  <span>
                    <b>{x.filename}</b>
                    <small>
                      {clock(x.duration)} · {(x.size_bytes / 1048576).toFixed(1)} MB · {fmt.format(new Date(x.created_at))}
                    </small>
                  </span>
                  <span className="pvm-actions">
                    <button type="button" className="mcl-outline-btn" onClick={() => onWatch({ url: x.url, name: x.filename })}>
                      {tx("watch")}
                    </button>
                    <button type="button" className="mcl-outline-btn" onClick={() => void act(`${x.id}/use`, "POST")} disabled={busy} data-testid="pv-use">
                      {tx("use")}
                    </button>
                    {sure === x.id ? (
                      <>
                        <button type="button" className="mcl-primary-btn" onClick={() => void act(x.id, "DELETE")} disabled={busy} data-testid="pv-delete-sure">
                          {tx("deleteSure")}
                        </button>
                        <button type="button" className="mcl-text-btn" onClick={() => setSure(null)}>
                          {tx("cancel")}
                        </button>
                      </>
                    ) : (
                      <button type="button" className="mcl-outline-btn" onClick={() => setSure(x.id)} disabled={busy} data-testid="pv-delete">
                        <Trash2 className="size-4" aria-hidden /> {tx("delete")}
                      </button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </article>
  );
}

function Modal({ label, close, onClose, locked = false, children }: { label: string; close: string; onClose: () => void; /** Sedang mengunggah: tidak bisa ditutup. */ locked?: boolean; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    box.current?.showModal();
  }, []);
  return (
    <dialog ref={box} className="cdb-dialog pvm-dialog" aria-label={label} onClose={onClose} onCancel={(e) => locked && e.preventDefault()} data-testid="pv-dialog">
      <div>
        <h2>{label}</h2>
        {children}
        <form method="dialog">
          <button className="mcl-outline-btn" disabled={locked} data-testid="pv-close">
            {close}
          </button>
        </form>
      </div>
    </dialog>
  );
}

/** Pilih berkas, lihat dulu, pilih sampul, lalu tayangkan. */
function UploadDialog({ slot, tx, onClose, onDone }: { slot: VideoSlot; tx: Tx; onClose: () => void; onDone: () => void }) {
  const [picked, setPicked] = useState<{ file: File; url: string } | null>(null);
  const [cover, setCover] = useState<{ blob: Blob; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pct, setPct] = useState<number | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const bad = (why: BadVideo) => tx(`bad.${why}`, { mb: VIDEO_MAX_MB });

  useEffect(() => () => void (picked && URL.revokeObjectURL(picked.url)), [picked]);
  useEffect(() => () => void (cover && URL.revokeObjectURL(cover.url)), [cover]);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setPicked(null);
    setCover(null);
    const why = await checkVideo(file).catch((): BadVideo => "unreadable");
    if (why) setError(bad(why));
    else setPicked({ file, url: URL.createObjectURL(file) });
  };
  const take = async () => {
    const v = video.current;
    const blob = v?.videoWidth ? await posterOf(v) : null;
    if (blob) setCover({ blob, url: URL.createObjectURL(blob) });
  };
  const publish = async () => {
    const v = video.current;
    if (!picked || !cover || !v) return;
    v.pause();
    setError(null);
    setPct(0);
    try {
      await publishPageVideo(slot, picked.file, cover.blob, { width: v.videoWidth, height: v.videoHeight, duration: v.duration }, setPct);
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : tx("failed"));
      setPct(null);
    }
  };

  const sending = pct !== null;
  return (
    <Modal label={`${tx("replace")}: ${tx(`slot.${slot}`)}`} close={tx("cancel")} onClose={onClose} locked={sending}>
      <input ref={input} type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" hidden onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} data-testid="pv-file" />
      {picked ? (
        <>
          <video
            ref={video}
            src={picked.url}
            controls
            playsInline
            preload="auto"
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              // Tanpa ukuran atau lama yang jelas, halaman tidak bisa menampilkannya dengan benar
              if (!v.videoWidth || !Number.isFinite(v.duration)) {
                setPicked(null);
                setError(bad("unreadable"));
              } else v.currentTime = Math.min(1, v.duration / 4);
            }}
            onSeeked={() => !cover && void take()}
            onError={() => {
              setPicked(null);
              setError(bad("unreadable"));
            }}
            data-testid="pv-preview"
          />
          <div className="pvm-cover">
            {/* eslint-disable-next-line @next/next/no-img-element -- sampul yang baru diambil dari video */}
            {cover ? <img src={cover.url} alt={tx("cover")} data-testid="pv-cover" /> : <span aria-busy />}
            <div>
              <b>{tx("cover")}</b>
              <p>{tx("coverHint")}</p>
              <button type="button" className="mcl-outline-btn" onClick={() => void take()} disabled={sending} data-testid="pv-cover-take">
                <ImageIcon className="size-4" aria-hidden /> {tx("coverTake")}
              </button>
            </div>
          </div>
          <div className="pvm-actions">
            <button type="button" className="cdb-btn" onClick={() => void publish()} disabled={sending || !cover} data-testid="pv-publish">
              {sending ? tx("sending", { n: pct }) : tx("publish")}
            </button>
            {sending ? (
              <span role="status">{tx("keepOpen")}</span>
            ) : (
              <button type="button" className="mcl-outline-btn" onClick={() => input.current?.click()}>
                {tx("other")}
              </button>
            )}
          </div>
        </>
      ) : (
        <button
          type="button"
          className="pvm-drop"
          onClick={() => input.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void pick(e.dataTransfer.files[0]);
          }}
          data-testid="pv-pick"
        >
          <Upload aria-hidden />
          <b>{tx("pick")}</b>
          <span>{tx("pickHint", { mb: VIDEO_MAX_MB })}</span>
          {!slot.startsWith("guide-") && <span>{tx(`hint.${slot}`)}</span>}
        </button>
      )}
      {error && (
        <p role="alert" className="pvm-alert" data-testid="pv-error">
          {error}
        </p>
      )}
    </Modal>
  );
}


function SenseiVideos({ tx }: { tx: Tx }) {
  const [items, setItems] = useState<SenseiVideoItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    api("/admin/site/videos/sensei", senseiVideosSchema)
      .then((r) => alive && setItems(r))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);
  return (
    <section aria-labelledby="pvm-sensei" data-testid="pv-sensei">
      <div className="pvm-head">
        <h2 id="pvm-sensei">{tx("sensei")}</h2>
        <Link href={ADD_SENSEI} className="mcl-primary-btn" data-testid="pv-sensei-add">
          <Upload className="size-4" aria-hidden /> {tx("senseiAdd")}
        </Link>
      </div>
      <p>{tx("senseiDesc")}</p>
      {failed ? (
        <p role="alert" className="pvm-alert">
          {tx("loadFailed")}
        </p>
      ) : !items ? (
        <div className="pvm-skel" aria-busy />
      ) : !items.length ? (
        <p>{tx("senseiNone")}</p>
      ) : (
        <ul className="mcl-card pvm-list mnb-scroll">
          {items.map((x) => (
            <li key={x.id}>
              <span>
                <b>{x.title}</b>
                <small>
                  {[x.level, x.lang.toUpperCase(), tx(x.status === "approved" ? "senseiLive" : "senseiReview")].filter(Boolean).join(" · ")}
                </small>
              </span>
              <Link href={`${ADD_SENSEI}&explain=${encodeURIComponent(x.key)}`} className="mcl-outline-btn">
                {tx("senseiEdit")} <ArrowRight className="size-4" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
