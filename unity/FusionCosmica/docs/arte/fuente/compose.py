import json, sys, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

FD = sys.argv[1]
OUT = sys.argv[2]
img = np.load("full.npy").astype(np.float64)
dep = np.load("full_depth.npy")
meta = json.load(open("full.json"))
H, W, _ = img.shape

# bloom suave desde las altas luces
lum = img @ np.array([0.2126, 0.7152, 0.0722])
bright = np.clip(lum - 1.1, 0, 3)
bi = Image.fromarray(np.clip(bright / 3 * 255, 0, 255).astype("uint8"))
bloom = np.zeros(lum.shape)
for rad, w in ((22, 0.45), (70, 0.35), (190, 0.3)):
    bloom += np.asarray(bi.filter(ImageFilter.GaussianBlur(rad))).astype(np.float64) / 255 * 3 * w
bloom = bloom[..., None] * np.array([1.0, 0.62, 0.30])[None, None, :]
img = img + bloom * 0.5

def aces(x):
    a, b, c, d, e = 2.51, 0.03, 2.43, 0.59, 0.14
    return np.clip((x * (a * x + b)) / (x * (c * x + d) + e), 0, 1)

img = aces(img * 1.12) ** (1 / 2.2)
yy, xx = np.mgrid[0:H, 0:W]
vig = 1 - 0.28 * (((xx - W / 2) / (W * 0.62)) ** 2 + ((yy - H * 0.52) / (H * 0.62)) ** 2)
img *= np.clip(vig, 0.6, 1)[..., None]
rng = np.random.default_rng(11)
img += rng.normal(0, 0.006, img.shape)
base = Image.fromarray((np.clip(img, 0, 1) * 255).astype("uint8")).convert("RGBA")

lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
d = ImageDraw.Draw(lay)
IV = (232, 226, 214)
def ink(a): return IV + (int(255 * a),)

def font(name, size): return ImageFont.truetype(f"{FD}/{name}", size)
mono = font("GeistMono-Regular.ttf", 26)
monos = font("GeistMono-Regular.ttf", 21)
title = font("Jura-Light.ttf", 40)
serif = font("InstrumentSerif-Italic.ttf", 78)

def visible(x, y, z, eps=0.08):
    xi, yi = int(round(x)), int(round(y))
    if not (0 <= xi < W and 0 <= yi < H): return False
    return z <= dep[yi, xi] * (1 + 1e-3) + eps

def spaced(x, y, text, f, fill, track, anchor="l"):
    widths = [d.textlength(ch, font=f) for ch in text]
    total = sum(widths) + track * (len(text) - 1)
    cx = x - total if anchor == "r" else x
    for ch, w in zip(text, widths):
        d.text((cx, y), ch, font=f, fill=fill)
        cx += w + track
    return total

M = 170
# trayectoria punteada sobre el suelo (con oclusion)
pts = meta["path"]
acc = 0.0; last = None
for (x, y, z) in pts:
    if last is not None:
        acc += np.hypot(x - last[0], y - last[1])
    last = (x, y)
    if acc >= 15:
        acc = 0
        if visible(x, y, z, eps=0.02) and M < x < W - M:
            d.ellipse((x - 2.1, y - 2.1, x + 2.1, y + 2.1), fill=ink(0.42))
# numerales
rom = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"]
import math, types
R = types.ModuleType("R"); R.__dict__["__name__"] = "R"
src = open("render.py").read().split("def main")[0]
import sys as _s; _argv = _s.argv; _s.argv = ["x", str(W)]
exec(src, R.__dict__); _s.argv = _argv
circ = []
for (c, r, *_r) in R.spheres:
    (sx, sy), z = R.project(c)
    (ex, ey), _ = R.project(c + R.right * r)
    circ.append((sx, sy, math.hypot(ex - sx, ey - sy)))
def free(box, pad=16):
    x0, y0, x1, y1 = box
    for (cx, cy, cr) in circ:
        nx = min(max(cx, x0), x1); ny = min(max(cy, y0), y1)
        if math.hypot(nx - cx, ny - cy) < cr + pad:
            return False
    return True
placed = []
for i, (cx, cy, cr) in enumerate(circ):
    t = rom[i]
    w = d.textlength(t, font=mono); h = 26
    if i == 10:
        cands = [(cx - w / 2, cy - cr * 1.32 - 40)]
    else:
        g = 34
        cands = [(cx - w / 2, cy + cr + g), (cx - cr - g - w, cy - h / 2), (cx + cr + g, cy - h / 2),
                 (cx - w / 2, cy - cr - g - h)]
        for k in range(1, 8):
            a_ = math.radians(90 + k * 20)
            for sgn in (1, -1):
                ang = math.radians(90) + sgn * (a_ - math.radians(90))
                px = cx + math.cos(ang) * (cr + g + w / 2); py = cy + math.sin(ang) * (cr + g + h / 2)
                cands.append((px - w / 2, py - h / 2))
    for (lx, ly) in cands:
        box = (lx, ly, lx + w, ly + h)
        if (i == 10 or free(box)) and all(box[2] < p[0] - 12 or box[0] > p[2] + 12 or box[3] < p[1] - 8 or box[1] > p[3] + 8 for p in placed):
            break
    placed.append(box)
    d.text((lx, ly - 6), t, font=mono, fill=ink(0.66))
boxes = placed

# cabecera
spaced(M, M - 14, "MASA SILENTE", title, ink(0.88), 14)
spaced(W - M, M - 4, "LÁMINA XI  ·  2026", monos, ink(0.55), 3, anchor="r")
d.line((M, M + 58, W - M, M + 58), fill=ink(0.22), width=1)
spaced(M, M + 82, "ONCE CUERPOS · UNA TRAYECTORIA · UNA SOLA REGLA", monos, ink(0.40), 4)

# regla graduada en el margen izquierdo
x0 = M - 70
top, bot = M + 220, H - M - 330
for k, y in enumerate(range(top, bot + 1, 22)):
    L = 22 if k % 10 == 0 else (13 if k % 5 == 0 else 7)
    d.line((x0, y, x0 + L, y), fill=ink(0.30 if L > 7 else 0.18), width=1)
d.line((x0, top, x0, bot), fill=ink(0.18), width=1)

# marcas de registro
def cross(cx, cy, s=26):
    d.line((cx - s, cy, cx + s, cy), fill=ink(0.45), width=1)
    d.line((cx, cy - s, cx, cy + s), fill=ink(0.45), width=1)
    d.ellipse((cx - 9, cy - 9, cx + 9, cy + 9), outline=ink(0.45), width=1)
for cx, cy in ((M / 2, M / 2), (W - M / 2, M / 2), (M / 2, H - M / 2), (W - M / 2, H - M / 2)):
    cross(cx, cy)

# pie
fy = H - M - 210
d.line((M, fy, W - M, fy), fill=ink(0.22), width=1)
d.text((M, fy + 40), "dos iguales, uno mayor.", font=serif, fill=ink(0.92))
spaced(M, fy + 150, "r(n+1) = 1,30 · r(n)", monos, ink(0.45), 3)
# barra de escala
sx1 = W - M; sx0 = sx1 - 360; sy = fy + 78
d.line((sx0, sy, sx1, sy), fill=ink(0.55), width=2)
for i in range(5):
    xx_ = sx0 + i * 90
    d.line((xx_, sy - (14 if i % 2 == 0 else 8), xx_, sy), fill=ink(0.55), width=2)
d.text((sx0, sy + 24), "0", font=monos, fill=ink(0.45))
tw = d.textlength("4 r0", font=monos)
d.text((sx1 - tw, sy + 24), "4 r0", font=monos, fill=ink(0.45))
spaced(W - M, fy + 150, "I → XI", monos, ink(0.45), 3, anchor="r")

out = Image.alpha_composite(base, lay).convert("RGB")
out.save(OUT, dpi=(300, 300))
print("boxes", [tuple(int(v) for v in b) for b in boxes])
