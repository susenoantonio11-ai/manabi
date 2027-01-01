"use client";

import { useState } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MediaImage } from "@/components/media/audio-player";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { cn } from "@/lib/utils";

/** Lebar asli mulai dari sini berarti halaman bertulisan (selebaran, tabel, pengumuman), bukan ilustrasi. */
const PAGE_WIDTH = 1000;

/**
 * Gambar soal. Ilustrasi tetap setinggi biasa; halaman bertulisan memakai lebar kolomnya supaya terbaca.
 * Perbesaran terjadi di tempat, bukan di dialog: saat ujian layar penuh, dialog di luar elemen layar penuh tidak terlihat.
 */
export function QuestionImage({ assetId, alt, className }: { assetId: string; alt: string; className?: string }) {
  const { t } = useI18n();
  const [page, setPage] = useState(false);
  const [big, setBig] = useState(false);
  return (
    <figure
      className="m-0 flex max-w-full min-w-0 flex-col items-start gap-1.5"
      onLoadCapture={(e) => e.target instanceof HTMLImageElement && setPage(e.target.naturalWidth >= PAGE_WIDTH)}
    >
      <div className={cn("max-w-full", big && "max-h-[85vh] w-full overflow-auto overscroll-contain rounded-md border")} tabIndex={big ? 0 : undefined}>
        <MediaImage
          assetId={assetId}
          alt={alt}
          className={big ? "h-auto max-h-none w-[max(100%,56rem)] max-w-none border-0" : page ? "h-auto max-h-none w-full max-w-[46rem]" : className}
        />
      </div>
      <Button type="button" size="sm" variant="outline" aria-pressed={big} onClick={() => setBig(!big)}>
        {big ? <ZoomOut aria-hidden /> : <ZoomIn aria-hidden />} {t(big ? "media.kecilkan_gambar" : "media.perbesar_gambar")}
      </Button>
    </figure>
  );
}
