"use client";

/**
 * Shinkansen beranda (docs/164, disetujui user 2026-12-27): berjalan dari kanan ke kiri di atas jembatan rel, setiap gerbong membawa ajakan
 * belajar bersama dalam satu bahasa. Salamnya mengikuti jam di perangkat pengunjung. Digambar MANABI dengan kode.
 */
import { useSyncExternalStore } from "react";

/** 0 pagi (4 sampai 10), 1 siang (11 sampai 14), 2 sore (15 sampai 17), 3 malam. */
const dayPart = () => {
  const h = new Date().getHours();
  return h < 4 || h >= 18 ? 3 : h < 11 ? 0 : h < 15 ? 1 : 2;
};
const everyMinute = (tell: () => void) => {
  const id = setInterval(tell, 60_000);
  return () => clearInterval(id);
};

/** Urutan dari user. Huruf baru di kalimat Khmer, Myanmar, atau Thailand = buat ulang berkas hurufnya (public/home/NOTICE.md). */
const CARS: { lang: string; hello: [string, string, string, string]; invite: string }[] = [
  { lang: "ja", hello: ["皆さん、おはようございます！", "皆さん、こんにちは！", "皆さん、こんにちは！", "皆さん、こんばんは！"], invite: "一緒に勉強しよう！" },
  { lang: "id", hello: ["Selamat pagi!", "Selamat siang!", "Selamat sore!", "Selamat malam!"], invite: "Ayo belajar bersama-sama!" },
  { lang: "vi", hello: ["Chào buổi sáng!", "Chào buổi trưa!", "Chào buổi chiều!", "Chào buổi tối!"], invite: "Cùng nhau học tiếng Nhật nhé!" },
  { lang: "km", hello: ["អរុណសួស្តី!", "ទិវាសួស្តី!", "សាយ័ណ្ហសួស្តី!", "សាយ័ណ្ហសួស្តី!"], invite: "តោះ រៀនភាសាជប៉ុនជាមួយគ្នា!" },
  { lang: "my", hello: ["မင်္ဂလာနံနက်ခင်းပါ!", "မင်္ဂလာနေ့လယ်ခင်းပါ!", "မင်္ဂလာညနေခင်းပါ!", "မင်္ဂလာညချမ်းပါ!"], invite: "ဂျပန်စာ အတူတူ လေ့လာကြစို့!" },
  { lang: "th", hello: ["สวัสดีตอนเช้า!", "สวัสดีตอนบ่าย!", "สวัสดีตอนเย็น!", "สวัสดีตอนค่ำ!"], invite: "มาเรียนภาษาญี่ปุ่นด้วยกันนะ!" },
  { lang: "en", hello: ["Good morning!", "Good afternoon!", "Good afternoon!", "Good evening!"], invite: "Let's learn Japanese together!" },
];

const Nose = ({ back }: { back?: boolean }) => (
  <svg className={back ? "is-back" : undefined} viewBox="0 0 284 64" aria-hidden>
    <path d="M284 0H150C96 3 48 28 10 49C-2 55 0 64 12 64H284Z" fill="#fff" />
    <path d="M284 45H18L10 50H284Z" fill="#2f63d6" />
    <path d="M284 53H4C-1 58 2 64 12 64H284Z" fill="#c9d1e0" />
    <path d="M128 9C106 12 88 20 74 28H120C126 28 130 25 130 20Z" fill="#17203f" />
    {[190, 216, 242].map((x) => (
      <rect key={x} x={x} y="14" width="16" height="15" rx="4" fill="#17203f" />
    ))}
    <path d="M162 8V52" stroke="#c9d1e0" strokeWidth="2" />
  </svg>
);

export function Shinkansen() {
  const part = useSyncExternalStore(everyMinute, dayPart, () => 1);
  // Dua rangkaian yang sama supaya putarannya menyambung, yang kedua tidak dibaca pembaca layar
  return (
    <div className="ht-train" translate="no" data-testid="ht-train" data-part={part}>
      <div className="ht-run">
        {[false, true].map((copy) => (
          <div key={String(copy)} className="ht-set" aria-hidden={copy}>
            <Nose />
            {CARS.map(({ lang, hello, invite }) => (
              <p key={lang} lang={lang}>
                <b>{hello[part]}</b> <span>{invite}</span>
              </p>
            ))}
            <Nose back />
          </div>
        ))}
      </div>
    </div>
  );
}
