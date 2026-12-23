"""第 7、8 階原圖畫了兩條尾巴：拿掉背後往上翹的那條，把尾鰭接到身體末端。
用法：python3 tools/one-tail.py <原圖資料夾> <輸出資料夾>（原圖在 git ad0ad27 的 star-sea/pets/）"""
import sys, math, json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as N
src, out = sys.argv[1:3]
C = {
 8: dict(head=[(286,206),(299,218),(309,233),(316,250),(319,264),(319,277)],
      cut=[(322,276),(333,280),(341,290),(349,297),(351,303),(357,304),(362,309),(366,312),(372,318),(376,321),(384,325),(392,330),(401,334),(408,338),(438,324),(431,321),(425,314),(418,307),(404,304),(412,300),(420,301),(430,306),(440,311),(450,316),(458,319),(511,319),(511,185),(300,185)],
      fluke=(413,115), neck=(455,214), ndir=(-52,-112), at=(110,664), adir=(.36,.93), s=.79, clip=[(430,0),(300,0),(300,190),(432,200),(432,262),(511,262),(511,0)],
      face=[(100,240),(135,212),(215,202),(270,218),(300,250),(307,282),(268,312),(225,338),(185,322),(112,298)]),
 7: dict(head=[(318,142),(330,158),(340,178),(347,200),(351,225),(351,254)],
      cut=[(360,251),(372,250),(384,252),(394,258),(400,267),(402,275),(410,277),(417,284),(425,285),(432,291),(437,302),(444,312),(445,322),(443,330),(449,340),(454,350),(457,357),(470,364),(485,373),(496,380),(555,384),(555,0),(335,0),(335,130)],
      fluke=(440,150), neck=(527,236), ndir=(-60,-130), at=(117,668), adir=(.34,.94), s=.76, clip=[(340,0),(340,200),(492,200),(495,290),(555,290),(555,0)],
      face=[(112,185),(160,150),(250,152),(308,190),(332,240),(300,262),(255,268),(200,262),(135,248)]),
}
def poly(size, pts, k=4, blur=0):
    m = Image.new('L', (size[0]*k, size[1]*k)); ImageDraw.Draw(m).polygon([(x*k, y*k) for x, y in pts], fill=255)
    m = m.resize(size, Image.LANCZOS); return m.filter(ImageFilter.GaussianBlur(blur)) if blur else m
def build(st, normal, mood):
    c = C[st]; W, H = normal.size; base = normal.copy()
    if mood is not None: base.paste(mood, (0, 0), Image.fromarray(np.minimum(np.array(poly((W, H), c['face'], blur=5)), 255).astype('uint8')))
    a = np.array(base).astype(float); al = a[..., 3].copy()
    # 1. 切掉上面的尾巴
    m = np.array(poly((W, H), c['head'] + c['cut'])) / 255; a[..., 3] = al * (1 - m)
    l, n = N.label(a[..., 3] > 6); hit = l[c['fluke'][1], c['fluke'][0]]
    if hit: a[..., 3][l == hit] = 0
    for i, z in enumerate(N.sum(a[..., 3] > 6, l, range(1, n + 1))):
        if z < 30: a[..., 3][l == i + 1] = 0
    # 2. 切口補一道跟原圖一樣的藍色邊光（只有藍色的部分）
    near = N.binary_dilation(m > .5, iterations=5) & (a[..., 3] > 20); d = N.distance_transform_edt(m < .5); blue = np.clip((a[..., 2] - a[..., 0]) / 60, 0, 1)
    yy, xx = np.mgrid[:H, :W]; zone = xx < c['head'][-1][0] + 2 if st == 8 else (yy < 262) | (yy > 352)
    k = (np.exp(-(d - .5) ** 2 / 7) * .75 * blue * near * zone)[..., None]; a[..., :3] = a[..., :3] * (1 - k) + np.array([92, 176, 255]) * k
    # 3. 尾鰭轉個方向，墊在身體末端後面
    f = np.array(normal).astype(float); f[..., 3] *= np.array(poly((W, H), c['clip'])) / 255
    fl, _ = N.label(f[..., 3] > 6); f[..., 3] *= N.binary_dilation(fl == fl[c['fluke'][1], c['fluke'][0]], iterations=2)
    PH = H + 200; an = math.atan2(c['adir'][1], c['adir'][0]) - math.atan2(c['ndir'][1], c['ndir'][0]); s = c['s']; co, si = math.cos(an) / s, math.sin(an) / s; X, Y = c['at']; nx, ny = c['neck']
    f[..., :3] *= f[..., 3:] / 255; fi = [Image.fromarray(f[..., i].astype('float32')) for i in range(4)]
    coef = (co, si, nx - co * X - si * Y, -si, co, ny + si * X - co * Y)
    F = np.stack([np.array(i.transform((W, PH), Image.AFFINE, coef, Image.BICUBIC)) for i in fi], -1).clip(0, 255)
    B = np.zeros((PH, W, 4)); B[:H] = a; B[..., :3] *= B[..., 3:] / 255
    yy, xx = np.mgrid[:PH, :W]; dx, dy = c['adir']; q = math.hypot(dx, dy); t = ((xx - X) * dx + (yy - Y) * dy) / q; side = abs((xx - X) * dy - (yy - Y) * dx) / q
    near = (side < 62) & (xx < c['at'][0] + 62) # 只動身體末端，不碰披風
    lab, _ = N.label((B[..., 3] > 6) & ~((B[..., 0] > B[..., 2] * 1.12) & (B[..., 3] > 6))); tail = N.binary_dilation(lab == lab[Y, X], iterations=2)
    fade = np.where(near & tail, 1 - np.clip((t + 16) / 26, 0, 1), 1.); fade = fade * fade * (3 - 2 * fade)
    F *= np.clip((t + 30) / 14, 0, 1)[..., None]
    B *= fade[..., None]; R = B + F * (1 - B[..., 3:] / 255)
    R[..., :3] = np.where(R[..., 3:] > 0, R[..., :3] * 255 / np.maximum(R[..., 3:], 1), 0)
    return Image.fromarray(R.clip(0, 255).round().astype('uint8'))
info = {}
for st in (7, 8):
    o = {m: Image.open(f'{src}/shark-{st}{m}.webp').convert('RGBA') for m in ('', '-happy', '-sad')}; W, H = o[''].size
    r = {'': build(st, o[''], None), '-happy': build(st, o[''], o['-happy']), '-sad': build(st, o[''], o['-sad'])}
    b = r[''].getchannel('A').point(lambda v: 255 * (v > 6)).getbbox(); b = (max(0, b[0] - 2), b[1] - 2, min(W, b[2] + 2), b[3] + 2)
    for m, i in r.items(): i.crop(b).save(f'{out}/shark-{st}{m}.webp', quality=92, method=6)
    info[st] = dict(old=[W, H], box=b)
print(json.dumps(info))
