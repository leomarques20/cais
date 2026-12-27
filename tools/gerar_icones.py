"""Gera os PNGs do ícone do Cais (mesmo desenho do icon.svg) com Pillow."""
from PIL import Image, ImageDraw
import os, sys

S = 4  # supersampling
def draw(size, full_bleed=False):
    W = 1024 * S
    im = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    def k(v): return int(v * S)
    if full_bleed:
        box, r = (0, 0, W, W), 0
    else:
        box, r = (k(100), k(100), k(924), k(924)), k(185)
    # gradiente vertical
    grad = Image.new("RGBA", (1, 256))
    for y in range(256):
        t = y / 255
        c = tuple(int(a + (b - a) * t) for a, b in zip((0x5b, 0x8c, 0xff), (0x3a, 0x2b, 0xd8))) + (255,)
        grad.putpixel((0, y), c)
    grad = grad.resize((box[2] - box[0], box[3] - box[1]))
    mask = Image.new("L", grad.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, grad.size[0], grad.size[1]), r, fill=255)
    im.paste(grad, box[:2], mask)
    d.rounded_rectangle((k(236), k(250), k(788), k(630)), k(46), fill="#f2f4fa")
    d.rounded_rectangle((k(236), k(250), k(788), k(324)), k(46), fill="#d9ddeb")
    d.rectangle((k(236), k(290), k(788), k(324)), fill="#d9ddeb")
    for cx, col in ((286, "#ff5f57"), (330, "#febc2e"), (374, "#28c840")):
        d.ellipse((k(cx - 15), k(272), k(cx + 15), k(302)), fill=col)
    d.rounded_rectangle((k(236), k(694), k(788), k(790)), k(40), fill=(255, 255, 255, 90))
    for i, col in enumerate(("#ffffff", "#ffd54a", "#4ade80", "#fb7185", "#38bdf8", "#c4b5fd")):
        x = 270 + 82 * i
        d.rounded_rectangle((k(x), k(712), k(x + 60), k(772)), k(16), fill=col)
    return im.resize((size, size), Image.LANCZOS)

out = sys.argv[1]
draw(192).save(os.path.join(out, "icon-192.png"))
draw(512).save(os.path.join(out, "icon-512.png"))
draw(512, full_bleed=True).save(os.path.join(out, "icon-maskable-512.png"))
ap = draw(180, full_bleed=True)
ap.save(os.path.join(out, "apple-touch-icon.png"))
print("ok")
