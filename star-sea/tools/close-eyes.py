"""替睜著眼的守護者做一張閉眼圖（眨眼、笑的時候用）：用眼睛四周的膚色補滿，再畫一條彎彎的眼線。
用法：在 star-sea/ 底下執行 python3 tools/close-eyes.py [角色-階段 ...]；眼睛的位置讀 js/motion.js 的 EYES。原圖不會被改動。"""
import re, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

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


def close(name):
    im = Image.open(f'pets/{name}.webp').convert('RGBA'); W, H = im.size
    out = np.asarray(im).astype(float)
    eyes = EYES[name]; tilt = 0
    if len(eyes) > 1: tilt = np.arctan2(eyes[1][1] - eyes[0][1], eyes[1][0] - eyes[0][0])
    lines = []
    for i, (ex, ey, er) in enumerate(eyes):
        cx, cy, r = ex * H, ey * H, er * H
        m = int(r * 2.3); x0, y0 = max(0, int(cx) - m), max(0, int(cy) - m); x1, y1 = min(W, int(cx) + m), min(H, int(cy) + m)
        A = out[y0:y1, x0:x1]; yy, xx = np.mgrid[y0:y1, x0:x1]; d = np.hypot(xx - cx, yy - cy) / r
        lum = A[..., :3] @ [.3, .59, .11]
        # 臉頰側（眼睛下方一圈）的亮度當作膚色基準，太暗的（睫毛、眉毛、輪廓）不拿來補
        ring = (d > 1.08) & (d < 1.6) & (A[..., 3] > 250); base = np.percentile(lum[ring], 70)
        good = ring & (lum > base * .72) & (lum < base * 1.28)
        dark = np.percentile(lum[d < .8], 8); ink = A[(d < .8) & (lum <= dark + 6)][:, :3].mean(0) * .8
        # 連著眼睛的深色睫毛一起補掉
        manta = name.startswith('manta')  # 魟的額頭是深色的，不能把深色都當睫毛；用眼睛四周原本的顏色由上到下接起來
        hole = d < (1.2 if manta else 1.06); lash = (lum < base * .66) & (d < 2) & (A[..., 3] > 200)
        for _ in range(0 if manta else int(r * (1.2 if name.startswith('jelly') else .9))):
            g = hole.copy(); g[1:] |= hole[:-1]; g[:-1] |= hole[1:]; g[:, 1:] |= hole[:, :-1]; g[:, :-1] |= hole[:, 1:]
            hole = hole | (g & lash)
        hf = np.asarray(Image.fromarray((hole * 255).astype('uint8')).filter(ImageFilter.MaxFilter(5))) > 0
        if manta: good = (d > 1.24) & (d < 1.75) & (A[..., 3] > 250)
        good &= ~hf
        fill = np.zeros_like(A[..., :3]); wt = np.zeros(d.shape)
        for s in (r * .28, r * .6, r * 1.3):  # 近的膚色優先，遠的補中間
            q = blur(good.astype(float), s); w = np.where(q > 1e-6, q, 0) / (q.max() + 1e-9) * (.02 if s > r else .2 if s > r * .4 else 1) + 1e-12
            for c in range(3): fill[..., c] += blur(A[..., c] * good, s) / (q + 1e-9) * w
            wt += w
        fill /= wt[..., None]
        for c in range(3): fill[..., c] = blur(fill[..., c], r * .12)
        soft = blur(hf.astype(float), max(1.2, r * .05)); soft = np.clip(soft * 1.6, 0, 1)[..., None] * (A[..., 3:] > 0)
        A[..., :3] = A[..., :3] * (1 - soft) + fill * soft
        lines.append((cx, cy, r, ink, -1 if len(eyes) > 1 and i == 0 else 1))
    img = Image.fromarray(np.clip(out, 0, 255).astype('uint8'), 'RGBA')
    S = 4; m = 2 * max(l[2] for l in lines); bx, by = int(max(0, min(l[0] for l in lines) - m)), int(max(0, min(l[1] for l in lines) - m))
    bw, bh = int(max(l[0] for l in lines) + m) - bx, int(max(l[1] for l in lines) + m) - by  # 只在眼睛附近放大畫，省時間
    lay = Image.new('RGBA', (bw * S, bh * S), (0, 0, 0, 0)); D = ImageDraw.Draw(lay)
    who = name.split('-')[0]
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
    a = np.asarray(img.split()[3]); img = Image.alpha_composite(img, lay); img.putalpha(Image.fromarray(a))
    img.save(f'pets/{name}-blink.webp', quality=88, method=4)


for n in sys.argv[1:] or EYES: close(n)
