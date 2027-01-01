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

const mailStatus = z.object({
  configured: z.boolean(),
  source: z.enum(["database", "environment"]).nullable(),
  config: z
    .object({
      host: z.string(),
      port: z.number(),
      security: z.enum(["ssl", "starttls", "none"]),
      username: z.string(),
      from_email: z.string(),
      from_name: z.string(),
    })
    .nullable(),
  password_set: z.boolean(),
  password_last4: z.string().nullable(),
});
type MailStatus = z.infer<typeof mailStatus>;
const testOut = z.object({ sent_to: z.string() });
const SELECT = "border-input bg-transparent dark:bg-input/30 h-9 w-full rounded-md border px-3 text-sm shadow-xs outline-none";

/** Contoh siap pakai. Port 465 = SSL, 587 = STARTTLS. */
const PRESETS = [
  { label: "Hostinger Email", host: "smtp.hostinger.com", port: 465, security: "ssl" as const },
  { label: "Gmail (App Password)", host: "smtp.gmail.com", port: 465, security: "ssl" as const },
];

/**
 * Email pengirim MANABI (admin). Dipakai untuk mengirim Student ID ke email siswa setelah daftar.
 * Password SMTP disimpan terenkripsi di server dan tidak pernah ditampilkan lagi.
 */
export function MailSettingsCard() {
  const [data, setData] = useState<MailStatus | null>(null);
  const [busy, setBusy] = useState<null | "save" | "test" | "delete">(null);
  const [form, setForm] = useState({ host: "", port: 465, security: "ssl" as "ssl" | "starttls" | "none", username: "", password: "", from_email: "", from_name: "MANABI" });

  function fill(s: MailStatus) {
    setData(s);
    if (s.config) setForm((f) => ({ ...f, ...s.config!, password: "" }));
  }

  useEffect(() => {
    let alive = true;
    api("/admin/mail", mailStatus)
      .then((s) => alive && fill(s))
      .catch(() => alive && toast.error("Gagal memuat pengaturan email"));
    return () => {
      alive = false;
    };
  }, []);

  async function onSave(e: FormEvent) {
    e.preventDefault();
    setBusy("save");
    try {
      fill(
        await api("/admin/mail", mailStatus, {
          method: "PUT",
          body: { ...form, port: Number(form.port), password: form.password || null },
        }),
      );
      toast.success("Email pengirim tersimpan terenkripsi");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan pengaturan email");
    } finally {
      setForm((f) => ({ ...f, password: "" }));
      setBusy(null);
    }
  }

  async function onTest() {
    setBusy("test");
    try {
      const r = await api("/admin/mail/test", testOut, { method: "POST" });
      toast.success(`Email uji terkirim ke ${r.sent_to}. Cek kotak masuk (dan folder spam).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Email uji gagal dikirim");
    } finally {
      setBusy(null);
    }
  }

  async function onDelete() {
    setBusy("delete");
    try {
      const s = await api("/admin/mail", mailStatus, { method: "DELETE" });
      setData(s);
      toast.success("Pengaturan email dihapus");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus");
    } finally {
      setBusy(null);
    }
  }

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <Card className="mt-6 scroll-mt-24" id="mail" data-testid="mail-settings">
      <CardHeader>
        <CardTitle>Email pengirim (admin)</CardTitle>
        <CardDescription>
          Dipakai untuk mengirim ID Siswa dan tautan lupa kata sandi ke email siswa. Password email disimpan terenkripsi di server dan
          tidak pernah ditampilkan lagi.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {!data ? (
          <Spinner />
        ) : (
          <>
            <p className="text-sm">
              Status:{" "}
              {data.configured ? (
                <Badge>
                  aktif · {data.config?.from_email}
                  {data.source === "environment" ? " · env" : ""}
                </Badge>
              ) : (
                <Badge variant="outline">belum diatur, ID Siswa dan lupa kata sandi belum bisa dikirim</Badge>
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <Button
                  key={p.label}
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setForm((f) => ({ ...f, host: p.host, port: p.port, security: p.security }))}
                >
                  {p.label}
                </Button>
              ))}
            </div>
            <form onSubmit={onSave} className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label htmlFor="mail-host">Server SMTP</Label>
                <Input id="mail-host" required value={form.host} onChange={set("host")} placeholder="smtp.hostinger.com" autoComplete="off" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="mail-port">Port</Label>
                <Input id="mail-port" required type="number" min={1} max={65535} value={form.port} onChange={set("port")} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="mail-security">Keamanan</Label>
                <select id="mail-security" className={SELECT} value={form.security} onChange={set("security")}>
                  <option value="ssl">SSL/TLS (port 465)</option>
                  <option value="starttls">STARTTLS (port 587)</option>
                  <option value="none">Tanpa enkripsi</option>
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="mail-username">Username (alamat email)</Label>
                <Input id="mail-username" value={form.username} onChange={set("username")} placeholder="noreply@nexstudio.id" autoComplete="off" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="mail-password">Password email</Label>
                <Input
                  id="mail-password"
                  type="password"
                  value={form.password}
                  onChange={set("password")}
                  autoComplete="new-password"
                  placeholder={data.password_set ? "Tersimpan. Kosongkan bila tidak diganti" : "Password kotak email"}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="mail-from">Alamat pengirim</Label>
                <Input id="mail-from" required type="email" value={form.from_email} onChange={set("from_email")} placeholder="noreply@nexstudio.id" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="mail-from-name">Nama pengirim</Label>
                <Input id="mail-from-name" required value={form.from_name} onChange={set("from_name")} />
              </div>
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <Button type="submit" disabled={busy !== null} data-testid="mail-save">
                  {busy === "save" && <Spinner />} Simpan
                </Button>
                <Button type="button" variant="outline" disabled={busy !== null || !data.configured} onClick={() => void onTest()} data-testid="mail-test">
                  {busy === "test" && <Spinner />} Kirim email uji ke akun saya
                </Button>
                {data.source === "database" && (
                  <Button type="button" variant="ghost" disabled={busy !== null} onClick={() => void onDelete()}>
                    Hapus pengaturan
                  </Button>
                )}
              </div>
            </form>
          </>
        )}
      </CardContent>
    </Card>
  );
}
