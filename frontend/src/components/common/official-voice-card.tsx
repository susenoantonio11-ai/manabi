"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { api } from "@/lib/api";

const voiceOut = z.object({ voice: z.string().nullable(), items: z.array(z.object({ id: z.string(), name: z.string(), preview: z.string().nullable() })), note: z.string().nullable(), chars: z.number(), cost: z.number() });
type VoiceOut = z.infer<typeof voiceOut>;

/** Suara resmi pembahasan MANABI (docs/85), khusus admin. Menyalakannya berarti ucapan baru memakai saldo HeyGen. */
export function OfficialVoiceCard() {
  const [data, setData] = useState<VoiceOut | string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    api("/admin/official-voice", voiceOut)
      .then((d) => alive && setData(d))
      .catch((e) => alive && setData(e instanceof Error ? e.message : "Suara resmi tidak bisa dimuat"));
    return () => {
      alive = false;
    };
  }, []);
  async function choose(voice: string | null) {
    setBusy(true);
    try {
      setData(await api("/admin/official-voice", voiceOut, { method: "PUT", body: { voice } }));
      toast.success(voice ? "Suara Anda sekarang menjadi suara resmi pembahasan" : "Pembahasan kembali memakai suara server MANABI");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Suara resmi gagal disimpan");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card className="mt-6 scroll-mt-24" id="official-voice" data-testid="official-voice-card">
      <CardHeader>
        <CardTitle>Suara resmi MANABI (admin)</CardTitle>
        <CardDescription>Suara Anda di My Voices HeyGen menggantikan suara server untuk pembahasan di Smart Classroom dan perbaikan kalimat di video. Jawaban langsung saat tanya jawab tetap memakai suara server. Di sini suara Anda dibacakan mesin HeyGen Voice, jadi warna suaranya berbeda dari video HeyGen.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        {data === null ? (
          <Spinner />
        ) : typeof data === "string" ? (
          <p role="alert">{data}</p>
        ) : (
          <>
            {data.items.map((v) => (
              <div key={v.id} className="flex flex-col gap-3 rounded-md border p-3" data-testid="official-voice-item">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="min-w-0 font-medium" style={{ overflowWrap: "anywhere" }}>
                    {data.voice === v.id && <Badge className="mr-2">suara resmi</Badge>}
                    {v.name}
                  </span>
                  <Button type="button" size="sm" variant={data.voice === v.id ? "outline" : "default"} disabled={busy} onClick={() => choose(data.voice === v.id ? null : v.id)} data-testid="official-voice-toggle">
                    {busy && <Spinner />} {data.voice === v.id ? "Kembali ke suara server" : "Jadikan suara resmi"}
                  </Button>
                </div>
                {v.preview && <audio controls preload="none" src={v.preview} className="w-full" aria-label={`Contoh suara ${v.name}`} />}
              </div>
            ))}
            {data.note && <p>{data.note}</p>}
            {data.voice && !data.items.some((v) => v.id === data.voice) && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>Suara resmi sedang tidak terbaca di HeyGen, jadi pembahasan memakai suara server untuk ucapan baru.</span>
                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => choose(null)}>
                  Kembali ke suara server
                </Button>
              </div>
            )}
            {!!data.items.length && (
              <p data-testid="official-voice-cost">
                Perkiraan biaya semua naskah pembahasan yang ada sekarang: ${data.cost.toFixed(2)} untuk {data.chars.toLocaleString("id-ID")} huruf dalam tiga bahasa. HeyGen tidak memberi angka pastinya. Setiap ucapan dibayar sekali, yaitu saat naskahnya disetujui, disimpan, atau pertama didengarkan.
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
