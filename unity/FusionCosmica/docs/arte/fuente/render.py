"""Masa Silente - lamina XI. Trazador de rayos analitico en numpy (esferas, suelo pulido, disco)."""
import sys, math
import numpy as np

W = int(sys.argv[1]) if len(sys.argv) > 1 else 600
H = int(W * 1.25)
OUT = sys.argv[2] if len(sys.argv) > 2 else "render.npy"
SS = int(sys.argv[3]) if len(sys.argv) > 3 else 1

def nrm(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)

def hexc(h):
    return np.array([int(h[i:i+2], 16) / 255.0 for i in (1, 3, 5)], dtype=np.float64) ** 2.2

BG = hexc("#0d0b13")

# ---------- escena ----------
R0, GROW = 0.17, 1.30
radii = [R0 * GROW ** i for i in range(10)]          # I..X sobre el suelo
mineral = ["#efeae0", "#ddd6c9", "#c7bfb1", "#ada597", "#918a7f", "#77716a",
           "#5f5a55", "#4a4642", "#383533"]          # marfil -> grafito
spheres = []  # (centro, radio, albedo, emisivo, tipo)

# trayectoria: espiral logaritmica sobre el suelo, de adelante-izquierda hacia atras
cx, cz = 1.0, 6.4
def path(t):
    rr = 3.55 - 0.2 * t
    a = math.radians(340) - t
    return cx + rr * math.cos(a), cz + rr * math.sin(a)

ts, centers = [], []
t = 0.0
prev = None
for i, r in enumerate(radii):
    while True:
        x, z = path(t)
        if prev is None:
            break
        px, pz, pr = prev
        if math.hypot(x - px, z - pz) >= pr + r + 0.22 + 0.03 * i:
            break
        t += 0.002
    centers.append((x, z))
    ts.append(t)
    prev = (x, z, r)

for i, ((x, z), r) in enumerate(zip(centers, radii)):
    if i < 9:
        spheres.append((np.array([x, r, z]), r, hexc(mineral[i]), np.zeros(3), "mineral"))
    else:
        spheres.append((np.array([x, r, z]), r, hexc("#ffd9a0"), hexc("#ffc27a") * 1.25, "star"))

# XI: el cuerpo que ya no devuelve luz, suspendido
t_end = ts[-1] + 0.9
BH_R = 0.9
BH_C = np.array([cx - 0.55, 4.75, cz + 0.4])
spheres.append((BH_C, BH_R, np.zeros(3), np.zeros(3), "void"))
STAR = spheres[9]
DISK_N = nrm(np.array([0.10, 1.0, -0.16]))
DISK_IN, DISK_OUT = BH_R * 1.45, BH_R * 2.35

KEY_L = nrm(np.array([-0.62, 0.80, -0.30]))
KEY_A = 0.10       # radio angular de la luz principal (sombras suaves)
KEY_C = hexc("#f4efe6") * 2.9
AMB_C = hexc("#2a2740") * 0.55

# ---------- camara ----------
EYE = np.array([-0.6, 7.6, -10.6])
TGT = np.array([1.05, 2.05, 6.2])
FOV = math.radians(40)
fwd = nrm(TGT - EYE)
right = nrm(np.cross(np.array([0, 1.0, 0]), fwd))
up = np.cross(fwd, right)

def project(p):
    d = p - EYE
    z = d @ fwd
    x = (d @ right) / z / math.tan(FOV / 2)
    y = (d @ up) / z / math.tan(FOV / 2)
    return (x * (H / 2) + W / 2, H / 2 - y * (H / 2)), z

# ---------- utilidades ----------
def hit_spheres(O, D, skip=None):
    tbest = np.full(D.shape[0], np.inf)
    idx = np.full(D.shape[0], -1)
    for k, (c, r, *_rest) in enumerate(spheres):
        if k == skip:
            continue
        oc = O - c
        b = np.einsum("ij,ij->i", oc, D)
        cc = np.einsum("ij,ij->i", oc, oc) - r * r
        disc = b * b - cc
        m = disc > 0
        tt = np.full(D.shape[0], np.inf)
        sq = np.sqrt(np.where(m, disc, 0))
        t0 = -b - sq
        tt = np.where(m & (t0 > 1e-4), t0, np.inf)
        better = tt < tbest
        tbest = np.where(better, tt, tbest)
        idx = np.where(better, k, idx)
    return tbest, idx

def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)

def visibility(P, Ldir, a, exclude=()):
    """Luz esferica de radio angular a vs. ocluyentes esfericos (analitico)."""
    v = np.ones(P.shape[0])
    for k, (c, r, alb, em, kind) in enumerate(spheres):
        if k in exclude:
            continue
        Dv = c - P
        d = np.linalg.norm(Dv, axis=1)
        d = np.maximum(d, r + 1e-3)
        b = np.arcsin(np.clip(r / d, 0, 1))
        cosang = np.einsum("ij,ij->i", Dv / d[:, None], Ldir)
        th = np.arccos(np.clip(cosang, -1, 1))
        aa = a if np.ndim(a) == 0 else a
        cover = np.minimum(1.0, (b / aa) ** 2)
        lit = smooth((th - b + aa) / (2 * aa))
        v *= 1 - (1 - lit) * cover
    return v

def ambient_occ(P, N, exclude=()):
    ao = np.ones(P.shape[0])
    for k, (c, r, *_r) in enumerate(spheres):
        if k in exclude:
            continue
        Dv = c - P
        d = np.linalg.norm(Dv, axis=1)
        d = np.maximum(d, r + 1e-3)
        ndl = np.clip(np.einsum("ij,ij->i", N, Dv / d[:, None]), 0, 1)
        ao *= 1 - ndl * (r / d) ** 2 * 0.95
    return ao

def star_light(P, N, exclude):
    c, r = STAR[0], STAR[1]
    Dv = c - P
    d = np.linalg.norm(Dv, axis=1)
    L = Dv / d[:, None]
    a = np.arcsin(np.clip(r / d, 0, 0.999))
    ndl = np.clip(np.einsum("ij,ij->i", N, L), 0, 1)
    vis = visibility(P, L, a, exclude=tuple(exclude) + (9,))
    return (hexc("#ffb25a") * 7.0)[None, :] * (ndl * vis / (d * d + 0.3))[:, None]

def shade_sphere(P, N, V, idx):
    out = np.zeros((P.shape[0], 3))
    for k in np.unique(idx):
        m = idx == k
        c, r, alb, em, kind = spheres[k]
        p, n, v = P[m], N[m], V[m]
        if kind == "star":
            ndv = np.clip(-np.einsum("ij,ij->i", n, v), 0, 1)
            limb = 0.28 + 0.72 * ndv ** 0.55          # oscurecimiento de limbo
            warm = hexc("#ff8a3a")[None, :] * (1 - ndv)[:, None] ** 2 * 1.4
            out[m] = em[None, :] * limb[:, None] + warm
            continue
        if kind == "void":
            ndv = np.clip(-np.einsum("ij,ij->i", n, v), 0, 1)
            ring = (1 - ndv) ** 7
            out[m] = (hexc("#9b6cff") * 0.5)[None, :] * ring[:, None]
            continue
        ndl = np.clip(n @ KEY_L, 0, 1)
        vis = visibility(p + n * 1e-3, np.broadcast_to(KEY_L, p.shape), KEY_A, exclude=(k,))
        ao = ambient_occ(p, n, exclude=(k,))
        # contacto con el suelo
        ao *= 1 - 0.55 * np.exp(-p[:, 1] * 6.0) * np.clip(-n[:, 1] + 0.2, 0, 1)
        sky = 0.55 + 0.45 * n[:, 1]
        diff = KEY_C[None, :] * (ndl * vis)[:, None] + AMB_C[None, :] * (sky * ao)[:, None]
        diff = diff + star_light(p, n, exclude=(k,)) * 1.0
        h = nrm(KEY_L[None, :] - v)
        spec = np.clip(np.einsum("ij,ij->i", n, h), 0, 1) ** 90 * 0.55 * vis
        ndv = np.clip(-np.einsum("ij,ij->i", n, v), 0, 1)
        fres = 0.03 + 0.25 * (1 - ndv) ** 5
        out[m] = alb[None, :] * diff + (spec[:, None] * KEY_C[None, :] * 0.35) + fres[:, None] * AMB_C[None, :] * ao[:, None]
    return out

def disk_hit(O, D):
    denom = D @ DISK_N
    t = ((BH_C - O) @ DISK_N) / np.where(np.abs(denom) < 1e-6, 1e-6, denom)
    P = O + D * t[:, None]
    q = P - BH_C
    rr = np.linalg.norm(q, axis=1)
    ok = (t > 0) & (rr > DISK_IN) & (rr < DISK_OUT)
    k = (rr - DISK_IN) / (DISK_OUT - DISK_IN)
    edge = smooth(k / 0.06) * smooth((1 - k) / 0.35)
    bands = 0.62 + 0.38 * np.cos(k * 58.0) * np.cos(k * 13.0)
    alpha = np.where(ok, edge * bands, 0) * 0.62
    col = (hexc("#ffe2b0")[None, :] * (1 - k)[:, None] ** 3 * 2.6 +
           hexc("#7d52e0")[None, :] * (k * (1 - k))[:, None] * 1.6)
    return np.where(ok, t, np.inf), alpha, col

def background(D):
    # vacio tibio con un levante muy suave detras del motivo
    g = np.clip(D @ up * 0.5 + 0.5, 0, 1)
    lift = np.exp(-((D @ right - 0.08) ** 2 + (D @ up + 0.02) ** 2) * 9.0)
    return BG[None, :] * (0.85 + 0.25 * g)[:, None] + hexc("#1c1830")[None, :] * lift[:, None] * 0.55

def floor_fade(P):
    dz = P[:, 2]
    return smooth((dz - 9.5) / 9.0) + smooth((np.abs(P[:, 0] - 1.0) - 7.5) / 6.0)

def render_rays(O, D):
    n = D.shape[0]
    col = background(D)
    depth = np.full(n, np.inf)

    ts_, idx = hit_spheres(O, D)
    tf = np.where(D[:, 1] < -1e-6, -O[:, 1] / np.where(D[:, 1] < -1e-6, D[:, 1], -1), np.inf)

    # suelo
    fm = (tf < ts_) & np.isfinite(tf)
    if fm.any():
        P = O[fm] + D[fm] * tf[fm][:, None]
        N = np.tile(np.array([0, 1.0, 0]), (P.shape[0], 1))
        vis = visibility(P, np.broadcast_to(KEY_L, P.shape), KEY_A)
        ao = ambient_occ(P, N)
        alb = hexc("#17151d")
        diff = KEY_C[None, :] * (KEY_L[1] * vis)[:, None] + AMB_C[None, :] * ao[:, None] * 1.2
        diff = diff + star_light(P, N, exclude=())
        c = alb[None, :] * diff
        # reflejo pulido
        Dr = D[fm].copy(); Dr[:, 1] *= -1
        tr, ir = hit_spheres(P + N * 1e-3, Dr)
        rm = np.isfinite(tr)
        cosi = np.clip(-D[fm][:, 1], 0, 1)
        fres = 0.025 + 0.22 * (1 - cosi) ** 4
        if rm.any():
            Pr = P[rm] + Dr[rm] * tr[rm][:, None]
            Nr = nrm(Pr - np.array([spheres[k][0] for k in ir[rm]]))
            rc = shade_sphere(Pr, Nr, Dr[rm], ir[rm])
            fade = np.exp(-Pr[:, 1] * 1.1)[:, None]
            isstar = (ir[rm] == 9)[:, None]
            rc = np.where(isstar, np.minimum(rc, 0.35), np.minimum(rc, 1.5))
            c[rm] = c[rm] + rc * fres[rm][:, None] * fade
        f = np.clip(floor_fade(P), 0, 1)[:, None]
        c = c * (1 - f) + background(D[fm]) * f
        col[fm] = c
        depth[fm] = tf[fm]

    sm = np.isfinite(ts_) & (ts_ <= tf)
    if sm.any():
        P = O[sm] + D[sm] * ts_[sm][:, None]
        N = nrm(P - np.array([spheres[k][0] for k in idx[sm]]))
        col[sm] = shade_sphere(P, N, D[sm], idx[sm])
        depth[sm] = ts_[sm]

    # disco de acrecion (transparente, emisivo)
    # anillo de luz curvada (mirando a camara, detras del cuerpo)
    Nc = nrm(EYE - BH_C)
    den = D @ Nc
    tl = ((BH_C - O) @ Nc) / np.where(np.abs(den) < 1e-6, 1e-6, den)
    q = np.linalg.norm(O + D * tl[:, None] - BH_C, axis=1) / BH_R
    lens = np.exp(-((q - 1.045) / 0.018) ** 2) * 0.85 + np.exp(-((q - 1.10) / 0.06) ** 2) * 0.16
    lens = np.where((tl > 0) & (tl < depth) & (q > 1.0), lens, 0)
    col = col + (hexc("#ffe7c2") * 0.9)[None, :] * lens[:, None]
    td, al, dc = disk_hit(O, D)
    front = td < depth
    a = np.where(front, al, 0)[:, None]
    col = col * (1 - a * 0.55) + dc * a
    return col, depth

def main():
    tanf = math.tan(FOV / 2)
    img = np.zeros((H, W, 3))
    dep = np.zeros((H, W))
    rows = max(1, 120000 // (W * SS * SS))
    for y0 in range(0, H, rows):
        y1 = min(H, y0 + rows)
        acc = np.zeros((y1 - y0, W, 3)); dacc = np.full((y1 - y0, W), np.inf)
        for sy in range(SS):
            for sx in range(SS):
                ys = (np.arange(y0, y1) + (sy + 0.5) / SS)
                xs = (np.arange(W) + (sx + 0.5) / SS)
                X, Y = np.meshgrid(xs, ys)
                u = (X - W / 2) / (H / 2) * tanf
                v = (H / 2 - Y) / (H / 2) * tanf
                D = nrm(fwd[None, :] + u.reshape(-1, 1) * right[None, :] + v.reshape(-1, 1) * up[None, :])
                O = np.broadcast_to(EYE, D.shape)
                c, d = render_rays(O, D)
                acc += c.reshape(y1 - y0, W, 3)
                dacc = np.minimum(dacc, (d * (D @ fwd)).reshape(y1 - y0, W))
        img[y0:y1] = acc / (SS * SS)
        dep[y0:y1] = dacc
        print(f"\r{y1}/{H}", end="", flush=True)
    print()
    meta = {
        "labels": [], "path": [], "W": W, "H": H,
    }
    for i, (c, r, *_r) in enumerate(spheres):
        if i < 10:
            base = c + np.array([0, -r, 0]) - fwd * np.array([1, 0, 1]) / np.linalg.norm(fwd[[0, 2]]) * 0
            # rotulo en el suelo, delante del cuerpo
            toward = EYE - c; toward[1] = 0; toward /= np.linalg.norm(toward)
            p = np.array([c[0], 0, c[2]]) + toward * (r + 0.32)
        else:
            p = c + np.array([0, -r - 0.55, 0])
        (sx, sy), z = project(p)
        meta["labels"].append((sx, sy, z))
    tt = np.linspace(-0.6, t_end + 0.2, 700)
    for t in tt:
        x, z = path(t)
        (sx, sy), dz = project(np.array([x, 0.004, z]))
        meta["path"].append((sx, sy, dz))
    # vertical punteada desde XI hasta el suelo
    drop = []
    for h in np.linspace(0.0, BH_C[1] - BH_R - 0.05, 120):
        (sx, sy), dz = project(np.array([BH_C[0], h, BH_C[2]]))
        drop.append((sx, sy, dz))
    meta["drop"] = drop
    (sx, sy), _ = project(STAR[0]); meta["star"] = (sx, sy)
    np.save(OUT, img.astype(np.float32))
    np.save(OUT.replace(".npy", "_depth.npy"), dep.astype(np.float32))
    import json
    json.dump(meta, open(OUT.replace(".npy", ".json"), "w"))

if __name__ == "__main__":
    main()
