/**
 * Server MANABI yang sama dengan web: akun, data, dan aturan aksesnya sama. Login memakai cookie yang disimpan sistem ponsel.
 * Jawaban GET terakhir disimpan, jadi pelajaran yang pernah dibuka tetap terbaca tanpa internet.
 */
import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { drop, keys, read, write } from "./store";

export const SITE = process.env.EXPO_PUBLIC_SITE ?? "https://manabi.nexstudio.id";
const BASE = `${process.env.EXPO_PUBLIC_API ?? SITE}/api/v1`;
const SAVED = "get:";

export class ApiError extends Error {
  constructor(
    /** 0 = tidak ada internet */
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
export const offline = (e: unknown) => e instanceof ApiError && (e.status === 0 || e.status >= 502);

type Options = { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown };

async function send(path: string, { method = "GET", body }: Options): Promise<Response> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), /^\/(ai|study)\//.test(path) && method === "POST" ? 120_000 : 25_000);
  try {
    return await fetch(path.startsWith("http") ? path : BASE + path, {
      method,
      credentials: "include",
      signal: stop.signal,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "offline", "offline");
  } finally {
    clearTimeout(timer);
  }
}

// Beberapa permintaan bisa kedaluwarsa bersamaan: cukup satu pembaruan login
let refreshing: Promise<boolean> | null = null;
const refresh = () =>
  (refreshing ??= send("/auth/refresh", { method: "POST" })
    .then((r) => r.ok)
    .finally(() => {
      refreshing = null;
    }));

/** Permintaan mentah, untuk suara dan berkas buku. */
export async function raw(path: string, options: Options = {}): Promise<Response> {
  let res = await send(path, options);
  if (res.status === 401 && !path.startsWith("/auth/") && path !== "/student-portal/login" && (await refresh())) res = await send(path, options);
  if (res.ok) return res;
  const json = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string; fields?: Record<string, unknown> } } | null;
  const field = json?.error?.fields && Object.values(json.error.fields)[0];
  throw new ApiError(res.status, json?.error?.code ?? "error", (typeof field === "string" && field) || json?.error?.message || `HTTP ${res.status}`);
}
export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const res = await raw(path, options);
  return (res.status === 204 ? null : await res.json()) as T;
}

export const saved = <T>(path: string): T | undefined => {
  const text = read(SAVED + path);
  return text === null ? undefined : (JSON.parse(text) as T);
};
export const clearSaved = () => keys().forEach((k) => k.startsWith(SAVED) && drop(k));

/** GET yang jawabannya disimpan. Tanpa internet memakai simpanan terakhir. */
export async function load<T>(path: string): Promise<T> {
  try {
    const data = await api<T>(path);
    write(SAVED + path, JSON.stringify(data));
    return data;
  } catch (e) {
    const old = offline(e) ? saved<T>(path) : undefined;
    if (old !== undefined) return old;
    throw e;
  }
}

/** Jawaban yang tidak pernah berubah (furigana, terjemahan, penjelasan). Diminta sekali, lalu terbaca tanpa internet. */
export async function once<T>(name: string, path: string, body: unknown, whole: (x: T) => boolean = () => true): Promise<T> {
  const old = saved<T>(name);
  if (old !== undefined) return old;
  const data = await api<T>(path, { method: "POST", body });
  if (whole(data)) write(SAVED + name, JSON.stringify(data));
  return data;
}

/** Simpanan tampil dulu, lalu diganti yang terbaru. path null = belum perlu. */
export function useLoad<T>(path: string | null) {
  const [st, setSt] = useState<{ path: string | null; data?: T; error?: ApiError }>({ path: null });
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (!path) return;
    let alive = true;
    const old = saved<T>(path);
    setSt((s) => ({ path, data: s.path === path && s.data ? s.data : old }));
    load<T>(path)
      .then((data) => alive && setSt({ path, data }))
      .catch((error: ApiError) => alive && setSt((s) => ({ ...s, error })));
    return () => {
      alive = false;
    };
  }, [path, round]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => s === "active" && setRound((n) => n + 1));
    return () => sub.remove();
  }, []);
  const now = st.path === path ? st : { data: undefined, error: undefined };
  return { data: now.data, error: now.error, reload: useCallback(() => setRound((n) => n + 1), []) };
}

/** Pesan kesalahan yang bisa dimengerti siswa. */
export const reason = (e: unknown, t: (id: string, en: string, ja: string) => string) =>
  offline(e)
    ? t("Tidak ada sambungan ke server. Periksa internetmu lalu coba lagi.", "Can't reach the server. Check your connection and try again.", "サーバーにつながりません。通信を確認して、もう一度お試しください。")
    : e instanceof ApiError
      ? e.message
      : t("Ada yang gagal. Coba lagi.", "Something went wrong. Try again.", "うまくいきませんでした。もう一度お試しください。");
