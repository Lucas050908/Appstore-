"""Giver Takts native skal (ikon, widgets, widget-skrift) Palisander-stilen og lader appen dreje (følger telefonens rotationslås).
Ændrer kun farver/billeder/skrift i base.apk – samme filnavne, ingen nye ressourcer.
Brug: python3 -I restyle_native.py <ind.apk> <ud.apk> <barlow.woff2> <store-ikon.png>"""
import sys, zipfile, io, struct, zlib, math
from PIL import Image, ImageDraw, ImageFilter
from fontTools.ttLib import TTFont

src, dst, woff2, store_icon = sys.argv[1:5]
le = lambda h: struct.pack('<I', int(h[1:], 16))
def recolor(data, pairs, name):
    for a, b in pairs:
        n = data.count(le(a))
        if n < 1: raise SystemExit(f'{name}: {a} ikke fundet')
        data = data.replace(le(a), le(b))
    return data

# ---------- billeder ----------
S = 4
def bez(p0, p1, p2, p3, n=24): return [tuple((1-t)**3*a + 3*(1-t)**2*t*b + 3*(1-t)*t*t*c + t**3*d for a, b, c, d in zip(p0, p1, p2, p3)) for t in (i / n for i in range(n + 1))]
def icon(size, legacy=True):
    N = size * S; im = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    g = Image.new('RGB', (N, N)); px = g.load()
    for y in range(N):
        for x in range(N):
            t = min(1, (x + y) / (2 * N) * 1.15); px[x, y] = tuple(int(a + (b - a) * t) for a, b in zip((0x3a, 0x22, 0x16), (0x07, 0x07, 0x07)))
    mask = Image.new('L', (N, N), 0); ImageDraw.Draw(mask).rounded_rectangle([0, 0, N - 1, N - 1], radius=int(N * 0.22), fill=255) if legacy else mask.paste(255, [0, 0, N, N])
    im.paste(g, (0, 0), mask)
    d = ImageDraw.Draw(im); k = N / 108; sc = 1.12 * (0.86 if legacy else 1)
    P = lambda x, y: ((54 + (x - 54) * sc) * k, (54 + (y - 54) * sc) * k)
    # plekter (perlemor)
    pts = bez((54, 29), (68, 29), (79, 35), (79, 45.5)) + bez((79, 45.5), (79, 59), (65, 74.5), (54, 80)) + bez((54, 80), (43, 74.5), (29, 59), (29, 45.5)) + bez((29, 45.5), (29, 35), (40, 29), (54, 29))
    pearl = Image.new('RGBA', (N, N)); pp = pearl.load(); cx, cy, R = P(46, 40)[0], P(46, 40)[1], N * 0.42
    for y in range(N):
        for x in range(N):
            t = min(1, math.hypot(x - cx, y - cy) / R); c = (255, 255, 255) if t < .05 else tuple(int(a + (b - a) * min(1, t)) for a, b in zip((0xf6, 0xf3, 0xee), (0xa8, 0xa1, 0x96)))
            pp[x, y] = c + (255,)
    pm = Image.new('L', (N, N), 0); ImageDraw.Draw(pm).polygon([P(*p) for p in pts], fill=255)
    sh = pm.filter(ImageFilter.GaussianBlur(N * 0.02)); shadow = Image.new('RGBA', (N, N), (0, 0, 0, 150)); im.paste(shadow, (int(N * .01), int(N * .02)), sh)
    im.paste(pearl, (0, 0), pm)
    ink = (0x2b, 0x1a, 0x12, 255)
    # node: hoved (roteret ellipse), hals og fane
    e = [(55 + 6 * math.cos(a) * math.cos(-0.38) - 4.4 * math.sin(a) * math.sin(-0.38) - 6, 64.5 + 6 * math.cos(a) * math.sin(-0.38) + 4.4 * math.sin(a) * math.cos(-0.38)) for a in (i / 40 * 2 * math.pi for i in range(40))]
    d.polygon([P(*p) for p in e], fill=ink)
    d.polygon([P(52.6, 64), P(52.6, 38.5), P(55.2, 38.5), P(55.2, 64)], fill=ink)
    fl = [(55.2, 38.5)] + bez((55.2, 38.5), (58.4, 39.7), (63.8, 42.1), (63.8, 48.3)) + bez((63.8, 48.3), (63.8, 50.1), (63.3, 51.7), (62.5, 52.9)) + bez((62.5, 52.9), (62.9, 49), (59.3, 46.3), (55.2, 45.5))
    d.polygon([P(*p) for p in fl], fill=ink)
    # ravgul streng under plektret
    return im.resize((size, size), Image.LANCZOS)

def panel(w, h, kind):
    """Rundet panel i Palisander-stil (afløser post-it). kind: 'panel' eller 'dark'"""
    N = S; im = Image.new('RGBA', (w * N, h * N), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    r = min(min(w, h) * N * (0.5 if kind == 'dark' and w < 120 else 0.16), (19 if kind == 'dark' else 40) * N)
    top, bot = ((0x1c, 0x1d, 0x21), (0x10, 0x11, 0x13)) if kind == 'panel' else ((0x0c, 0x0c, 0x0d), (0x0a, 0x0a, 0x0b))
    for y in range(h * N):
        t = y / (h * N); c = tuple(int(a + (b - a) * t) for a, b in zip(top, bot)) + (255,)
        d.line([(0, y), (w * N, y)], fill=c)
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, w * N - 1, h * N - 1], radius=r, fill=255)
    out = Image.new('RGBA', im.size, (0, 0, 0, 0)); out.paste(im, (0, 0), m)
    ImageDraw.Draw(out).rounded_rectangle([1, 1, w * N - 2, h * N - 2], radius=r, outline=(0x3a, 0x3d, 0x42, 255) if kind == 'panel' else (0xff, 0xb2, 0x3e, 255), width=max(2, int(N * 1.5)))
    return out.resize((w, h), Image.LANCZOS)

def png_chunks(b):
    assert b[:8] == b'\x89PNG\r\n\x1a\n'; i = 8; out = []
    while i < len(b):
        n = struct.unpack('>I', b[i:i + 4])[0]; t = b[i + 4:i + 8]; out.append((t, b[i + 8:i + 8 + n])); i += 12 + n
    return out
def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
def ninepatch_replace(b, img):
    """Ny pixeldata, men behold 9-patch-chunks (npTc m.fl.) så strækning og polstring er uændret."""
    ch = png_chunks(b); w, h = struct.unpack('>II', ch[0][1][:8]); img = img.resize((w, h)).convert('RGBA')
    raw = b''.join(b'\x00' + img.tobytes()[y * w * 4:(y + 1) * w * 4] for y in range(h))
    ihdr = struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)
    out = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr)
    for t, d in ch[1:]:
        if t in (b'IHDR', b'IDAT', b'IEND', b'PLTE', b'tRNS', b'sRGB', b'gAMA', b'cHRM', b'iCCP'): continue
        out += chunk(t, d)
    return out + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
def size_of(b): return struct.unpack('>II', png_chunks(b)[0][1][:8])

def preview(b, kind):
    w, h = size_of(b); im = panel(w, h, 'panel'); d = ImageDraw.Draw(im)
    def bar(x, y, ww, hh, c): d.rounded_rectangle([x, y, x + ww, y + hh], radius=hh / 2, fill=c)
    if kind == 'next':
        bar(w * .05, h * .28, w * .25, h * .07, (0x9a, 0xa0, 0xa8, 255)); bar(w * .05, h * .52, w * .5, h * .14, (0xee, 0xf0, 0xf3, 255))
        s = min(h * .6, w * .12); d.rounded_rectangle([w * .9 - s, h * .2, w * .9, h * .2 + s], radius=s * .3, fill=(0x0a, 0x0a, 0x0b, 255), outline=(0xff, 0xb2, 0x3e, 255), width=3)
        cx, cy = w * .9 - s / 2, h * .2 + s / 2; d.polygon([(cx - s * .15, cy - s * .2), (cx - s * .15, cy + s * .2), (cx + s * .2, cy)], fill=(0xff, 0xb2, 0x3e, 255))
    elif kind == 'streak':
        bar(w * .1, h * .12, w * .3, h * .05, (0x9a, 0xa0, 0xa8, 255)); bar(w * .1, h * .25, w * .45, h * .16, (0xee, 0xf0, 0xf3, 255)); bar(w * .1, h * .5, w * .55, h * .07, (0xee, 0xf0, 0xf3, 255))
        bar(w * .1, h * .75, w * .8, h * .04, (0x33, 0x35, 0x3a, 255)); bar(w * .1, h * .75, w * .5, h * .04, (0xff, 0xb2, 0x3e, 255)); bar(w * .1, h * .85, w * .45, h * .05, (0xff, 0xb2, 0x3e, 255))
    else:
        s = min(w, h) * .45; d.ellipse([w / 2 - s / 2, h / 2 - s / 2, w / 2 + s / 2, h / 2 + s / 2], outline=(0xff, 0xb2, 0x3e, 255), width=4)
    buf = io.BytesIO(); im.save(buf, 'PNG', optimize=True); return buf.getvalue()

# ---------- skrift ----------
f = TTFont(woff2); f.flavor = None; fb = io.BytesIO(); f.save(fb); barlow = fb.getvalue()

zin = zipfile.ZipFile(src); zout = zipfile.ZipFile(dst, 'w')
for it in zin.infolist():
    data = zin.read(it.filename); n = it.filename
    if n == 'AndroidManifest.xml':
        # screenOrientation: 1 (portrait) -> 2 (user). Attributnavnet ligger på indeks 6 i strengpuljen.
        pat = struct.pack('<I', 6) + b'\xff\xff\xff\xff\x08\x00\x00\x10'
        assert data.count(pat + struct.pack('<I', 1)) == 1, 'screenOrientation ikke fundet'
        data = data.replace(pat + struct.pack('<I', 1), pat + struct.pack('<I', 2))
    elif n == 'resources.arsc':
        data = recolor(data, [('#FF12110F', '#FF070707'), ('#FF1D1B17', '#FFEEF0F3'), ('#FF736C5B', '#FF9AA0A8'), ('#FF2B4BD8', '#FFFFB23E'), ('#FFF3D867', '#FFFFB23E')], n)
    elif n == 'res/drawable/$ic_bg__0.xml': data = recolor(data, [('#FFF6B35E', '#FF3A2216'), ('#FFE0564A', '#FF070707')], n)
    elif n == 'res/drawable/ic_fg.xml': data = recolor(data, [('#FFFFFFFF', '#FFE9E4DB'), ('#FF1D1B17', '#FF2B1A12')], n)
    elif n == 'res/drawable/ic_play.xml': data = recolor(data, [('#FFF3D867', '#FFFFB23E')], n)
    elif n == 'res/drawable/ic_flame.xml': data = recolor(data, [('#FFB4471F', '#FFFFB23E')], n)
    elif n == 'res/drawable/bar.xml': data = recolor(data, [('#FF1D1B17', '#FFFFB23E'), ('#22000000', '#33FFFFFF')], n)
    elif n == 'res/font/caveat.ttf': data = barlow
    elif n.endswith('/postit_yellow.9.png') or n.endswith('/postit_orange.9.png'): w, h = size_of(data); data = ninepatch_replace(data, panel(w, h, 'panel'))
    elif n.endswith('/postit_dark.9.png'): w, h = size_of(data); data = ninepatch_replace(data, panel(w, h, 'dark'))
    elif '/preview_' in n: data = preview(data, n.split('preview_')[1].split('.')[0])
    elif n.startswith('res/mipmap-') and n.endswith('ic_launcher.png'):
        w, h = size_of(data); buf = io.BytesIO(); icon(w).save(buf, 'PNG', optimize=True); data = buf.getvalue()
    zout.writestr(it, data)
zout.close()
icon(192).save(store_icon)
print('ok')
