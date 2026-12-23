"use client";

import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { api } from "@/lib/api";

const keyOut = z.object({ configured: z.boolean(), last4: z.string().nullable(), updated_at: z.string().nullable(), decrypt_ok: z.boolean(), balance: z.string().nullable(), message: z.string().nullable() });
type KeyOut = z.infer<typeof keyOut>;

/** Kunci API HeyGen untuk membuat video Sensei (docs/82), khusus admin. Dikirim sekali, disimpan terenkripsi, tidak pernah ditampilkan lagi. */
export function HeyGenKeyCard() {
  const [data, setData] = useState<KeyOut | null>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    api("/admin/ai-keys/heygen", keyOut)
      .then((d) => alive && setData(d))
      .catch((e) => toast.error(e instanceof Error ? e.message : "Gagal memuat kunci HeyGen"));
    return () => {
      alive = false;
    };
  }, []);
  // Datang dari tautan di Add Material: kartunya baru ada setelah data akun termuat
  useEffect(() => {
    if (window.location.hash === "#heygen") document.getElementById("heygen")?.scrollIntoView({ block: "center" });
  }, []);

  async function run(what: string, job: () => Promise<KeyOut>, done: string) {
    setBusy(what);
    try {
      setData(await job());
      toast.success(done);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan kunci HeyGen");
    } finally {
      setValue("");
      setBusy(null);
    }
  }
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (value.trim()) void run("save", () => api("/admin/ai-keys/heygen", keyOut, { method: "PUT", body: { api_key: value.trim() } }), "Kunci HeyGen tersimpan terenkripsi");
  };

  return (
    <Card className="mt-6" id="heygen" data-testid="heygen-key-card">
      <CardHeader>
        <CardTitle>Video Sensei: kunci API HeyGen (admin)</CardTitle>
        <CardDescription>
          Dipakai pilihan &quot;Buat otomatis&quot; di Add Material. Saldo API HeyGen terpisah dari kredit langganan. Kunci disimpan terenkripsi di server dan hanya 4 karakter terakhirnya yang ditampilkan.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {!data ? (
          <Spinner />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm" data-testid="heygen-key-status">
              <div className="flex flex-col gap-0.5">
                <span className="font-medium">
                  {data.configured ? <Badge>terpasang ••••{data.last4}</Badge> : <Badge variant="outline">belum diisi</Badge>}
                  {data.balance && <span className="ml-2">Sisa saldo {data.balance}</span>}
                </span>
                {!data.decrypt_ok && <span>Kunci tersimpan tetapi tidak bisa dibuka lagi. Isi ulang kuncinya.</span>}
                {data.message && <span>{data.message}</span>}
              </div>
              {data.configured && (
                <Button type="button" size="sm" variant="outline" disabled={!!busy} onClick={() => run("delete", () => api("/admin/ai-keys/heygen", keyOut, { method: "DELETE" }), "Kunci HeyGen dihapus")}>
                  {busy === "delete" && <Spinner />} Hapus
                </Button>
              )}
            </div>
            <form onSubmit={save} className="flex flex-col gap-1.5" autoComplete="off">
              <Label htmlFor="heygen-key">{data.configured ? "Ganti kunci" : "Kunci API"}</Label>
              <div className="flex gap-2">
                <Input id="heygen-key" type="password" autoComplete="new-password" spellCheck={false} value={value} onChange={(e) => setValue(e.target.value)} placeholder="Tempel kunci dari HeyGen" />
                <Button type="submit" disabled={!!busy || !value.trim()}>
                  {busy === "save" && <Spinner />} Uji dan simpan
                </Button>
              </div>
              <p className="text-xs">
                Buat kuncinya di{" "}
                <a className="underline" href="https://platform.heygen.com/api-keys" target="_blank" rel="noreferrer">
                  halaman API keys HeyGen
                </a>
                . Menguji kunci tidak memakai saldo.
              </p>
            </form>
          </>
        )}
      </CardContent>
    </Card>
  );
}
