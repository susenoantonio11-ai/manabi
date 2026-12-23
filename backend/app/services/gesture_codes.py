"""Kode tetap gestur dan ekspresi Sensei (docs/83). Dibaca dari video dasar, jangan diubah dan jangan dipakai ulang untuk arti lain.

Kode gestur diawali G, kode ekspresi diawali E, supaya tidak tertukar dengan kode jenis materi (BP, KJ, KK, DK, CK, KW)."""

VERSION = 1  # versi cara membaca di worker/gestures.py

GESTURES = {
    "GS": "Siap, tangan di bawah",
    "GW": "Menyambut, kedua tangan melebar",
    "GB": "Menjelaskan, kedua tangan terbuka",
    "GD": "Tangan di dada",
    "GP": "Satu tangan ke sisi papan",
    "GL": "Satu tangan ke sisi luar",
    "GT": "Telunjuk, poin penting",
    "GO": "Tanda oke",
    "GM": "Kepalan semangat",
    "GJ": "Jempol, pujian",
}
EXPRESSIONS = {
    "EN": "Tenang",
    "ES": "Senyum",
    "EG": "Gembira, senyum lebar",
    "EA": "Alis terangkat, menekankan atau bertanya",
    "EF": "Serius, alis turun",
}
QUALITIES = {"good": "Bagus", "fair": "Cukup", "stiff": "Kaku"}
