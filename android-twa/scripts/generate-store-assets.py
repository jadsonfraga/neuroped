#!/usr/bin/env python3
"""Gera os ativos visuais da loja a partir da identidade existente.

Saidas (deterministicas a partir de client/public/icon-512.png):
  client/public/icon-maskable-512.png   escudo com respiro (zona segura)
  client/public/icon-maskable-192.png   idem, 192
  client/public/icon-monochrome-512.png silhueta branca p/ icone tematico
  android-twa/store/assets/feature-graphic-1024x500.png

Por que script e nao so os PNGs: o caminho de push disponivel neste ambiente
aceita apenas arquivos UTF-8, entao os binarios gerados aqui precisam ser
commitados por quem tiver push Git comum. Depois de gerar e commitar os
PNGs, apontar manifest.json (purpose maskable/monochrome) e
twa-manifest.template.json (maskableIconUrl/monochromeIconUrl) para eles.

Uso: python3 android-twa/scripts/generate-store-assets.py  (requer Pillow)
"""
import os

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
icon = Image.open(os.path.join(ROOT, "client/public/icon-512.png")).convert("RGB")
bg = icon.getpixel((8, 8))

for size in (512, 192):
    canvas = Image.new("RGB", (size, size), bg)
    inner = int(size * 0.76)  # zona segura maskable: circulo central de 80%
    canvas.paste(
        icon.resize((inner, inner), Image.LANCZOS),
        ((size - inner) // 2, (size - inner) // 2),
    )
    canvas.save(os.path.join(ROOT, f"client/public/icon-maskable-{size}.png"))

mask = icon.convert("L").point(lambda v: 255 if v > 110 else 0)
mask = mask.filter(ImageFilter.GaussianBlur(1))
inner = int(512 * 0.76)
tmp = Image.new("L", (512, 512), 0)
tmp.paste(mask.resize((inner, inner), Image.LANCZOS), ((512 - inner) // 2,) * 2)
mono = Image.new("RGBA", (512, 512), (255, 255, 255, 0))
mono.paste(Image.new("RGBA", (512, 512), (255, 255, 255, 255)), (0, 0), tmp)
mono.save(os.path.join(ROOT, "client/public/icon-monochrome-512.png"))

W, H = 1024, 500
fg = Image.new("RGB", (W, H))
px = fg.load()
c1, c2 = (10, 26, 54), (43, 16, 85)
for x in range(W):
    t = x / W
    col = tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))
    for y in range(H):
        px[x, y] = col
sz = 340
rounded = Image.new("L", (sz, sz), 0)
ImageDraw.Draw(rounded).rounded_rectangle([0, 0, sz, sz], radius=64, fill=255)
fg.paste(icon.resize((sz, sz), Image.LANCZOS), (70, (H - sz) // 2), rounded)
d = ImageDraw.Draw(fg)
serif = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"
sans = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
d.text((460, 150), "NeuroPed", font=ImageFont.truetype(serif, 84), fill=(255, 255, 255))
d.text((464, 262), "PLATAFORMA CLÍNICA PEDIÁTRICA",
       font=ImageFont.truetype(sans, 25), fill=(210, 215, 240))
d.text((464, 312), "Dr. Jadson Fraga · Neuropediatria",
       font=ImageFont.truetype(sans, 27), fill=(235, 238, 255))
out = os.path.join(ROOT, "android-twa/store/assets")
os.makedirs(out, exist_ok=True)
fg.save(os.path.join(out, "feature-graphic-1024x500.png"))
print("ativos gerados: icon-maskable-512/192, icon-monochrome-512, feature-graphic-1024x500")
