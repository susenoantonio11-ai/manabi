# Nada dan gaya benar-benar terdengar (docs/91)

> Diganti docs/92 untuk ElevenLabs: `STRONG` dan stability 0,3 dihapus, tag pendek diulang sesudah koma seperti video HeyGen lama.

Permintaan user 2026-12-24 00:16 WIB: setelah gaya dan gestur dipilih, suaranya harus lebih impresif, happy, dan sesuai gayanya.

## Penyebab suara tetap datar
- Penyebab utama: gaya yang dipilih user belum pernah dipasang di naskah ～がる. Tombol "Pakai gaya ini" harus ditekan dulu dan halaman tidak mengatakannya, jadi suara dibuat tanpa nada sama sekali. Mesinnya juga masih HeyGen Voice.
- Tag yang dikirim hanya satu kata (`[happy]`), dan pilihan Halus atau Kuat hanya mengubah jumlah tagnya, bukan kekuatan nadanya.
- Contoh bawaan HeyGen di kartu suara juga tidak pernah mengikuti gaya.

## Sekarang
- Gaya yang dipilih langsung dipasang saat contoh atau suara dibuat. "Pakai gaya ini" tetap ada untuk memeriksa tagnya dulu. Tanpa pilihan, panel menunjukkan "Tanpa gaya".

| Pilihan | ElevenLabs lewat HeyGen | HeyGen Voice |
|---|---|---|
| Halus | tag pendek, stability 0,5 | tag pendek |
| Kuat, atau tag yang dipasang sendiri | arahan lengkap (`STRONG`), stability 0,3 | awalan `extremely` (`STRONG_HEYGEN`) |

- Klon dan mesinnya tetap sama dengan docs/90. Hanya stability yang turun, dan hanya untuk naskah bernada kuat, karena nilai rendah memberi mesin ruang untuk memainkan nada. Akibatnya hasil tiap potongan bisa sedikit lebih bervariasi.
- `style` dan `similarity_boost` tidak dikirim, karena HeyGen mengabaikannya untuk `eleven_v4`.
- Kekuatan awal sekarang Kuat. Kalimat, naskah, dan papan tidak berubah.
- Halaman menandai suara lama yang tidak berlaku lagi beserta biaya membuatnya, dan contoh yang dibuat sebelum gaya diganti.

Suara MANABI tetap tidak mengenal nada, dan tag gestur hanya menggerakkan avatar, tidak mengubah suara.

## Belum terbukti
Diuji dengan HeyGen tiruan. Seberapa kuat nadanya pada suara klon user baru terdengar dari contoh yang user buat sendiri.
