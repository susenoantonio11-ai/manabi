"use client";

/** Kunci centang "Saya bukan robot" (docs/235), khusus akun official. Disimpan hanya bila pasangan kuncinya terbukti bekerja. */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Captcha, type CaptchaHandle } from "@/components/auth/captcha";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n/auth-i18n";

const out = z.object({ site_key: z.string().nullable() });
const said = (e: unknown) => toast.error(e instanceof Error ? e.message : "Gagal. Coba lagi.");

export function CaptchaCard() {
  const { locale } = useI18n();
  const [saved, setSaved] = useState<string | null>();
  const [site, setSite] = useState("");
  const [secret, setSecret] = useState("");
  const [trying, setTrying] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const box = useRef<CaptchaHandle>(null);

  useEffect(() => {
    let alive = true;
    api("/admin/captcha", out).then((d) => alive && setSaved(d.site_key)).catch((e) => alive && said(e));
    return () => {
      alive = false;
    };
  }, []);

  async function run(job: () => Promise<void>) {
    setBusy(true);
    try {
      await job();
    } catch (e) {
      said(e);
      box.current?.reset();
    } finally {
      setBusy(false);
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (trying !== site.trim()) {
      setToken(null);
      setBlocked(false);
      return setTrying(site.trim());
    }
    void run(async () => {
      setSaved((await api("/admin/captcha", out, { method: "PUT", body: { site_key: trying, secret: secret.trim(), token } })).site_key);
      setSite("");
      setSecret("");
      setTrying(null);
      toast.success("Centang \"Saya bukan robot\" sudah menyala di login dan daftar");
    });
  };
  const ready = trying !== null && trying === site.trim();

  return (
    <Card className="mt-6 scroll-mt-24" id="captcha" data-testid="captcha-settings">
      <CardHeader>
        <CardTitle>Centang &quot;Saya bukan robot&quot; (admin)</CardTitle>
        <CardDescription>
          Dipakai di halaman Masuk, Daftar, dan Lupa password. Kuncinya gratis dari Cloudflare, menu Turnstile, dengan alamat manabi.nexstudio.id. Secret Key
          disimpan terenkripsi dan tidak pernah ditampilkan lagi.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {saved === undefined ? (
          <Spinner />
        ) : (
          <>
            <p className="text-sm">Status: {saved ? <Badge>menyala · …{saved.slice(-4)}</Badge> : <Badge variant="outline">belum dipasang</Badge>}</p>
            <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="captcha-site">Site Key</Label>
                <Input id="captcha-site" required minLength={10} value={site} onChange={(e) => setSite(e.target.value)} placeholder="0x4AAAAAAA..." autoComplete="off" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="captcha-secret">Secret Key</Label>
                <Input id="captcha-secret" required minLength={10} type="password" value={secret} onChange={(e) => setSecret(e.target.value)} autoComplete="new-password" />
              </div>
              {ready && (
                <div className="sm:col-span-2">
                  <p className="mb-2 text-sm">{blocked ? "Centangnya tidak bisa dimuat. Periksa Site Key dan alamat situs di Cloudflare." : "Centang di bawah ini dulu, lalu tekan Simpan."}</p>
                  <div className="max-w-sm">
                    <Captcha key={trying} ref={box} siteKey={trying} locale={locale} onToken={setToken} onBlocked={() => setBlocked(true)} />
                  </div>
                </div>
              )}
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <Button type="submit" disabled={busy || (ready && !token)} data-testid="captcha-save">
                  {busy && <Spinner />} {ready ? "Simpan" : "Coba kuncinya"}
                </Button>
                {saved && (
                  <Button type="button" variant="ghost" disabled={busy} onClick={() => void run(async () => setSaved((await api("/admin/captcha", out, { method: "DELETE" })).site_key))}>
                    Matikan centang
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
