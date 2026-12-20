# Implementation Guide

## Sebelum mengubah kode
1. Baca struktur repository, framework, routing, design system, icon library, dan sistem i18n yang sudah dipakai.
2. Temukan implementasi Student Portal dan komponen header/sidebar yang sedang aktif.
3. Bandingkan route aktual dengan kontrak menu di master prompt. Jangan menebak route yang belum ada.
4. Catat perubahan minimal; jangan mengganti seluruh shell bila hanya perlu styling.

## Integrasi aset
- Simpan panorama kampus pada public asset path yang digunakan aplikasi (contoh `/public/assets/MANABI_Campus_Momiji_Background.png`).
- Gunakan mascot sebagai referensi untuk membuat aset produksi yang konsisten. Untuk icon kecil, buat versi vector/transparent original dengan detail yang tetap terbaca pada 24–48 px.
- Pastikan prasasti `学び日本語学校` merupakan bagian dari gambar batu, bukan elemen HTML yang ditempel di atasnya.
- Gunakan `object-position` untuk menjaga sekolah dan prasasti tetap terlihat pada berbagai viewport.

## Komponen yang disarankan
- `StudentPortalLayout`: shell page, header, sidebar, content.
- `BrandHeader`: logo, tagline, Japanese subtitle, search, notifications, locale, auth.
- `MainSidebar`: exact nested navigation.
- `ManabiSenseiHero`: robot kimono, headline, benefits.
- `StudentPortalLoginCard`: reuse existing authentication flow.
- `PortalFeatureCard`: Manabi Studio, Assessment, Tsunagu.

## Integrasi backend
- Jangan mengimplementasikan auth baru. Gunakan endpoint/session/SSO existing.
- Jangan hardcode badge notification; bind ke unread count jika API tersedia.
- Role gating Question Bank dan materi tetap di backend. UI visibility tidak menggantikan authorization.
- Jangan membuat route menu yang belum ada. Link ke route aktual setelah audit.

## QA / deployment
Jalankan perintah yang memang tersedia pada repository: lint, typecheck, unit tests, e2e, build. Review visual pada desktop 1440px, tablet 768px, mobile 390px. Jangan deploy, restart container, mengubah `.env`, database, bucket, atau konfigurasi server tanpa persetujuan eksplisit.
