"use client";

/** Subtitle 12 bahasa untuk semua pembahasan yang tayang (docs/152): berapa yang sudah ada, mana yang kurang, dan tombol melengkapinya. */
import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { fill } from "@/components/course/jlpt-text";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { FILL_URL, fillSchema, type Fill } from "@/lib/subtitle-fill";
import { TRANSLATE_LANGS } from "@/lib/translate-langs";
import type { DeskText } from "./desk-text";
import { Head, Notice, message } from "./parts";

const CLOCK = { id: "id-ID", en: "en-GB", ja: "ja-JP" } as const;
const REFRESH_MS = 15000;

export function SubtitleFill({ T }: { T: DeskText }) {
  const S = T.subtitles;
  const { locale } = useI18n();
  const [data, setData] = useState<Fill | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => api(FILL_URL, fillSchema).then(setData), []);
  useEffect(() => {
    load().catch((err) => setError(message(err, T.failed)));
  }, [load, T]);
  const open = !!data?.gaps.length;
  const watching = open && !!data?.on;
  useEffect(() => {
    if (!watching) return;
    const t = window.setInterval(() => load().catch(() => undefined), REFRESH_MS);
    return () => window.clearInterval(t);
  }, [watching, load]);

  const turn = async (on: boolean) => {
    setBusy(true);
    setError(null);
    try {
      setData(await api(FILL_URL, fillSchema, { method: "PUT", body: { on } }));
    } catch (err) {
      setError(message(err, T.notSaved));
    } finally {
      setBusy(false);
    }
  };
  const state = () => {
    if (!data) return null;
    if (!data.ai) return S.aiOff;
    if (!data.on) return data.gaps.length ? fill(S.cost, { n: data.calls, m: data.limit }) : S.offFull;
    if (!data.gaps.length) return S.auto;
    if (data.paused_until) return fill(S.paused, { t: new Date(data.paused_until).toLocaleTimeString(CLOCK[locale], { hour: "2-digit", minute: "2-digit" }), x: data.error ?? "" });
    if (data.used >= data.limit) return fill(S.limit, { m: data.limit });
    return `${fill(S.working, { n: data.calls, m: data.limit })}${data.error ? ` ${fill(S.last, { x: data.error })}` : ""}`;
  };
  const stuck = !!data?.on && open && (!!data.paused_until || !!data.error);
  return (
    <section id="subtitle" className="t-sc" data-testid="subtitle-fill" data-on={data?.on} data-gaps={data?.gaps.length}>
      <Head title={S.title} note={!data ? (error ? T.failed : T.loading) : !data.items ? S.none : open ? fill(S.lack, { a: data.gaps.length, b: data.items }) : fill(S.full, { b: data.items })} />
      {error && <Notice tone="warn" text={error} testId="subtitle-fill-error" />}
      {data && data.items > 0 && (
        <>
          <ul className="v-langs" data-testid="subtitle-fill-langs">
            {data.langs.map((x) => (
              <li key={x.lang} className={x.done === x.total ? "is-full" : ""}>
                <span lang={x.lang}>{TRANSLATE_LANGS.find((l) => l.code === x.lang)?.label ?? x.lang}</span>
                <b>
                  {x.done}/{x.total}
                </b>
              </li>
            ))}
          </ul>
          <p className="v-fill-state" role="status" data-testid="subtitle-fill-state">
            {data.on && open && data.ai && !data.paused_until && data.used < data.limit && <Loader2 className="size-5 flex-none animate-spin" aria-hidden />}
            <span>{state()}</span>
          </p>
          <div className="v-fill-go">
            {(!data.on || stuck) && (
              <button type="button" className="t-kc is-hi" disabled={busy || !data.ai} onClick={() => void turn(true)} data-testid="subtitle-fill-on">
                {data.on ? S.again : open ? S.start : S.keep}
              </button>
            )}
            {data.on && (
              <button type="button" className="t-kc" disabled={busy} onClick={() => void turn(false)} data-testid="subtitle-fill-off">
                {S.stop}
              </button>
            )}
          </div>
          {open && (
            <ul className="v-list v-gaps mnb-scroll" data-testid="subtitle-fill-gaps">
              {data.gaps.map((x) => (
                <li key={x.id}>
                  <b lang="ja">{x.title}</b>
                  <small>
                    {x.kind === "video" ? T.video.videoKind : T.video.boardKind}, {x.langs.length === data.langs.length ? S.all : fill(S.gap, { x: x.langs.map((c) => TRANSLATE_LANGS.find((l) => l.code === c)?.label ?? c).join(", ") })}
                  </small>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
