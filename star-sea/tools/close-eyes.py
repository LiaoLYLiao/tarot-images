"""替睜著眼的守護者做一張閉眼圖（眨眼、笑的時候用）：讓眼睛四周的膚色平滑地接進來，再畫一條彎彎的眼線。
用法：在 star-sea/ 底下執行 python3 tools/close-eyes.py [角色-階段 ...]；眼睛的位置讀 js/motion.js 的 EYES。原圖不會被改動。"""
import re, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ndi, sparse
from scipy.sparse.linalg import splu

src = open('js/motion.js').read()
body = src[src.index('const EYES = {'):src.index('\n};')]
EYES = {k: eval(v) for k, v in re.findall(r"'([a-z]+-\d)': (\[\[.*?\]\])", body)}


def blur(a, s):
    """三次方框平均，很接近高斯模糊，但快得多"""
    n = max(1, int(round(s * .97)))
    for _ in range(3):
        for ax in (0, 1):
            p = [(0, 0), (0, 0)]; p[ax] = (n + 1, n)
            c = np.cumsum(np.pad(a, p, mode='edge'), axis=ax)
            hi, lo = [slice(None)] * 2, [slice(None)] * 2
            hi[ax] = slice(2 * n + 1, None); lo[ax] = slice(0, -(2 * n + 1))
            a = np.maximum(0, c[tuple(hi)] - c[tuple(lo)]) / (2 * n + 1)
    return a


def membrane(A, hole, body):
    """把洞補滿：洞邊的顏色固定不動，裡面平滑地接起來（解拉普拉斯方程），所以看不出接縫"""
    h, w = hole.shape; idx = -np.ones((h, w), int); ys, xs = np.nonzero(hole); idx[ys, xs] = np.arange(len(ys))
    # 邊上的顏色先抹勻一點，單一個白點或黑點才不會拖出一條線
    keep = (~hole & body).astype(float); q = blur(keep, 2.2) + 1e-6
    edge = np.stack([blur(A[..., c] * keep, 2.2) / q for c in range(3)], -1)
    n = len(ys); diag = np.zeros(n); rhs = np.zeros((n, 3)); I, J = [], []
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        Y, X = ys + dy, xs + dx; ok = (Y >= 0) & (Y < h) & (X >= 0) & (X < w); Y, X = np.clip(Y, 0, h - 1), np.clip(X, 0, w - 1)
        ok &= body[Y, X]; inner = ok & hole[Y, X]; rim = ok & ~hole[Y, X]
        diag += ok; I.append(np.nonzero(inner)[0]); J.append(idx[Y, X][inner]); rhs[rim] += edge[Y, X][rim]
    I, J = np.concatenate(I), np.concatenate(J)
    M = sparse.csr_matrix((-np.ones(len(I)), (I, J)), (n, n)) + sparse.diags(np.maximum(diag, 1e-3))
    F = A[..., :3].copy(); F[ys, xs] = splu(M.tocsc()).solve(rhs)
    return F


COVER = {'manta-1': [((.15, .43), (.4, .562)), ((.4, .562), (.57, .6)), ((.56, .6), (.8, .492))]}
INK = {'jelly': (52, 18, 58), 'seahorse': (48, 24, 20), 'manta': (30, 18, 58), 'turtle': (46, 28, 20), 'whaleshark': (34, 26, 52)}


def close(name):
    im = Image.open(f'pets/{name}.webp').convert('RGBA'); W, H = im.size; who = name.split('-')[0]
    out = np.asarray(im).astype(float); rng = np.random.default_rng(7)
    eyes = EYES[name]; tilt = 0
    if len(eyes) > 1: tilt = np.arctan2(eyes[1][1] - eyes[0][1], eyes[1][0] - eyes[0][0])
    P = [(x * H, y * H, q * H) for x, y, q in eyes]; pad = 3.2 * max(q for *_, q in P)
    x0, x1 = max(0, int(min(x for x, *_ in P) - pad)), min(W, int(max(x for x, *_ in P) + pad)); y0, y1 = max(0, int(min(y for _, y, _ in P) - pad)), min(H, int(max(y for _, y, _ in P) + pad))
    A = out[y0:y1, x0:x1]; yy, xx = np.mgrid[y0:y1, x0:x1]; lum = A[..., :3] @ [.3, .59, .11]; body = A[..., 3] > 235
    for (ax, ay), (bx, by) in COVER.get(name, []):  # 斗篷蓋住的地方不能補，也不拿它的顏色
        body &= ~((xx >= min(ax, bx) * H) & (xx <= max(ax, bx) * H) & (yy > (ay + (by - ay) * (xx / H - ax) / (bx - ax)) * H))
    # 兩隻眼睛一起挖掉再補，才不會沾到另一隻眼睛的顏色
    hole = np.zeros(lum.shape, bool)
    for cx, cy, r in P:
        d = np.hypot(xx - cx, yy - cy) / r; ring = (d > 1.1) & (d < 1.7) & body; base = np.percentile(lum[ring], 60)
        lash = (lum < min(base * .68, 92 if who == 'jelly' else 78 if who != 'manta' else 48)) & (d < (2.7 if who == 'jelly' else 2.2)) & body  # 睫毛與眼線：比四周暗很多
        near = d < 1.12; lab, _ = ndi.label(ndi.binary_dilation(near | lash, iterations=1)); mine = lab == lab[np.unravel_index(np.argmin(d), d.shape)]
        hole |= ndi.binary_dilation(near | (lash & mine), iterations=max(1, int(round(r * .15))))
    hole &= body
    F = membrane(A, hole, body)
    fine = lum - blur(lum, 2); rim = ndi.binary_dilation(hole, iterations=5) & ~hole & (abs(fine) < 6); amp = np.std(fine[rim])  # 補一點原本就有的細紋理
    F += (blur(rng.normal(0, 1, lum.shape), 1) * amp * 2)[..., None] * hole[..., None]
    soft = (np.maximum(np.clip(blur(hole.astype(float), 1.5) * 2 - .5, 0, 1), hole) * body)[..., None]
    A[..., :3] = A[..., :3] * (1 - soft) + F * soft
    lines = [(cx, cy, r, np.array(INK[who]), -1 if len(P) > 1 and k == 0 else 1) for k, (cx, cy, r) in enumerate(P)]
    img = Image.fromarray(np.clip(out, 0, 255).astype('uint8'), 'RGBA')
    S = 4; m = 2 * max(l[2] for l in lines); bx, by = int(max(0, min(l[0] for l in lines) - m)), int(max(0, min(l[1] for l in lines) - m))
    bw, bh = int(max(l[0] for l in lines) + m) - bx, int(max(l[1] for l in lines) + m) - by  # 只在眼睛附近放大畫，省時間
    lay = Image.new('RGBA', (bw * S, bh * S), (0, 0, 0, 0)); D = ImageDraw.Draw(lay)
    for cx, cy, r, ink, side in lines:
        col = tuple(int(v) for v in ink) + (255,); ca, sa = np.cos(tilt), np.sin(tilt)
        P = lambda u, v: ((cx - bx + u * ca - v * sa) * S, (cy - by + u * sa + v * ca) * S)
        n = 40; pts = [(u, .34 * (1 - u * u) - .02) for u in np.linspace(-1, 1, n)]
        for u, v in pts:  # 中間粗、兩端細
            w = r * (.035 + .07 * (1 - u * u) ** .6) * S; x, y = P(u * r * .82, v * r + r * .12); D.ellipse((x - w, y - w, x + w, y + w), fill=col)
        for a, b in zip(pts, pts[1:]): D.line([P(a[0] * r * .82, a[1] * r + r * .12), P(b[0] * r * .82, b[1] * r + r * .12)], fill=col, width=max(1, int(r * .09 * S)))
        if who in ('jelly', 'seahorse', 'manta'):  # 有睫毛的角色，外側補兩三根
            for u, l in ((.95, .34), (.7, .3), (.42, .22)) if who == 'jelly' else ((.92, .24), (.66, .2)):
                v = .34 * (1 - u * u) + .1; D.line([P(side * u * r * .82, v * r), P(side * (u * .82 + l * .7) * r, (v + l * .75) * r)], fill=col, width=max(2, int(r * .075 * S)))
    full = Image.new('RGBA', (W, H), (0, 0, 0, 0)); full.paste(lay.resize((bw, bh), Image.LANCZOS), (bx, by)); lay = full
    a = np.asarray(img.split()[3]); la = np.array(lay); la[y0:y1, x0:x1, 3][~body] = 0; lay = Image.fromarray(la, 'RGBA'); img = Image.alpha_composite(img, lay); img.putalpha(Image.fromarray(a))
    img.save(f'pets/{name}-blink.webp', quality=88, method=4)


for n in sys.argv[1:] or EYES: close(n)
