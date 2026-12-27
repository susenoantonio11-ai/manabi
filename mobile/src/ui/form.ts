import { useState } from "react";
import { reason } from "@/lib/api";
import { useSay } from "@/lib/i18n";

/** Aturan kata sandi yang sama dengan server. */
export const strong = (s: string, min: number) => s.length >= min && /\p{L}/u.test(s) && /\d/.test(s);

/** Satu tombol kirim: sibuk selama berjalan, dan sebab gagalnya selalu tertulis. */
export function useSubmit() {
  const { t } = useSay();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(reason(e, t));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, submit, setError };
}
