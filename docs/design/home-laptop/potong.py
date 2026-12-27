# Memotong hasil render, memudarkan bayangannya, mengosongkan layarnya, lalu mencetak nilai CSS untuk home.css (.ht-lap dan .ht-pic).
import json, sys
from PIL import Image, ImageChops, ImageDraw

SRC, OUT = sys.argv[1], sys.argv[2]  # folder besar.png dan kecil.png, folder public/home
for n in ("besar", "kecil"):
    im, j = Image.open(f"{SRC}/{n}.png"), json.load(open(f"{SRC}/{n}.json"))
    W, a = im.width, im.split()[3]
    # Layar sewarna bingkainya: isinya dipasang di situs
    big = Image.new("L", (W * 4, im.height * 4))
    ImageDraw.Draw(big).polygon([(x * 4, y * 4) for x, y in j["corners_bl_br_tr_tl"]], fill=255)
    im.paste((44, 43, 43, 255), mask=big.resize(im.size, Image.LANCZOS))
    box, m = a.point(lambda v: 255 if v > 250 else 0).getbbox(), int(0.07 * W)
    b = (box[0] - m, box[1] - m, box[2] + m, box[3] + m)
    im = im.crop(b)
    a, f = im.split()[3], int(0.065 * W)
    ramp = lambda size: [min(255, 255 * min(x, size - 1 - x) // f) for x in range(size)]
    gx, gy = Image.new("L", (im.width, 1)), Image.new("L", (1, im.height))
    gx.putdata(ramp(im.width)); gy.putdata(ramp(im.height))
    fade = ImageChops.multiply(gx.resize(im.size), gy.resize(im.size))
    im.putalpha(ImageChops.lighter(ImageChops.multiply(a, fade), a.point(lambda v: v if v > 200 else 0)))
    im.save(f"{OUT}/laptop-{n}.webp", quality=88, method=6)
    p, c = j["pose"], lambda v: f"{v / im.width * 100:.4f}cqw"
    e = lambda v: f"{v:.6f}"
    we = ((j["corners_bl_br_tr_tl"][1][0] - j["corners_bl_br_tr_tl"][0][0]))  # lebar layar di gambar
    s = we / p["sw"]
    u, v = p["u"], p["v"]
    w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    x, y, z = (q * s for q in p["tl"])
    print(f"/* {n} */ .ht-lap {{ --m: {m / (im.width - 2 * m) * 100:.3f}%; width: {im.width / (im.width - 2 * m) * 100:.3f}%; aspect-ratio: {im.width} / {im.height}; }}")
    print(f".ht-pic {{ width: {c(we)}; transform: translate({c(W / 2 - b[0])}, {c(j['h'] / 2 - b[1])}) perspective({c(p['f'])}) translate3d({c(x)}, {c(y)}, {c(z + p['f'])}) matrix3d({', '.join(map(e, [*u, 0, *v, 0, *w, 0, 0, 0, 0, 1]))}); }}")
