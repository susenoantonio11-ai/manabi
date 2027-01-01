"""Sensei seluruh badan atau setengah badan dibaca server (docs/238), supaya papan lama tidak tampil dulu di video baru."""
from fractions import Fraction

import numpy as np
import pytest

from app.models import ExplainerVideo
from app.services import framing
from app.services.storage import get_storage


def _video(path, width, height, box, blank=0):
    """Hasil olahan tiruan: gambar di atas, topeng badan di bawah. blank = bingkai awal tanpa Sensei."""
    import av
    with av.open(str(path), "w") as f:
        s = f.add_stream("mpeg4", rate=Fraction(10))
        s.codec_context.width, s.codec_context.height, s.codec_context.pix_fmt, s.codec_context.bit_rate = width, height * 2, "yuv420p", 4_000_000
        for i in range(blank + 10):
            img = np.zeros((height * 2, width, 3), np.uint8)
            if i >= blank:
                x0, x1, y0, y1 = box
                img[y0:y1, x0:x1] = (150, 120, 100)
                img[height + y0:height + y1, x0:x1] = 255
            for p in s.encode(av.VideoFrame.from_ndarray(img, format="rgb24")):
                f.mux(p)
        for p in s.encode():
            f.mux(p)
    return path


@pytest.mark.parametrize(("size", "box", "blank", "found"), [
    ((540, 960), (170, 370, 60, 940), 0, "full"),     # rekaman tegak, sampai sepatu
    ((800, 960), (240, 560, 40, 958), 0, "full"),     # sampai paha: tidak tegak, dulu papan lama tampil dulu
    ((540, 960), (170, 370, 60, 940), 17, "full"),    # Sensei baru muncul di detik 1,7
    ((470, 480), (20, 450, 20, 478), 0, "bust"),      # video lama setengah badan
    ((540, 960), (0, 0, 0, 0), 0, "unknown"),
])
def test_body_is_read_from_the_mask(tmp_path, size, box, blank, found):
    assert framing.read(_video(tmp_path / "v.mp4", *size, box, blank), *size) == found


def test_old_upright_recording_with_cut_shoulders_is_bust():
    img, mask = np.zeros((100, 60, 3), np.uint8), np.zeros((100, 60), np.uint8)
    img[:, :] = (10, 20, 50)
    mask[10:, 15:45] = mask[54:, :15] = mask[52:, 45:] = 255
    assert framing._bust_sleeves(img, mask, 570 / 960)
    assert not framing._bust_sleeves(img, mask, 800 / 960)
    mask[54:, :15] = 0
    assert not framing._bust_sleeves(img, mask, 570 / 960)


def test_every_video_is_read_once(db, tmp_path):
    st = get_storage("local")
    st.put_at("video/a.mp4", _video(tmp_path / "a.mp4", 800, 960, (240, 560, 40, 958)).read_bytes())
    st.put_at("video/rusak.mp4", b"bukan video")
    rows = [ExplainerVideo(target_key=f"grammar:{n}", title=n, lang="id", status="approved", source={}, source_hash="x", filename="a.mp4", size_bytes=1,
                           mime_type="video/mp4", storage_backend="local", video_key=f"video/{n}.mp4", width=800, height=960, keyed=True) for n in ("a", "rusak")]
    db.add_all(rows)
    db.commit()
    assert framing.step(db) is False
    for x in rows:
        db.refresh(x)
    assert [x.framing for x in rows] == ["full", "unknown"]
