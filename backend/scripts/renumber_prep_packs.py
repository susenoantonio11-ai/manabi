"""Susun ulang nomor paket Persiapan menurut SIMULATION_FIRST di services/prep_packs.py (docs/250).

Pakai: python -m scripts.renumber_prep_packs. Isi paket dan hasil siswa tidak berubah, hanya nomornya.
"""
from app.db.session import SessionLocal
from app.services import prep_packs

if __name__ == "__main__":
    with SessionLocal() as db:
        n = prep_packs.renumber(db)
        db.commit()
    print(f"{n} nomor berubah")
