"""Junta as capturas antes/depois da prova de navegação lado a lado.

Uso: python3 tests/e2e/navigation-refinement-side-by-side.py <pasta-raiz> [--log]
Com --log, imprime cada composição em base64 entre marcadores, para quem só
consegue ler o log do job. Só capturas sintéticas.
"""
import base64
import io
import sys
from pathlib import Path

from PIL import Image, ImageDraw

root = Path(sys.argv[1])
print_log = "--log" in sys.argv
out = root / "lado-a-lado"
out.mkdir(parents=True, exist_ok=True)

for before in sorted((root / "antes").glob("*.png")):
    after = root / "depois" / before.name
    if not after.exists():
        continue
    a, b = Image.open(before).convert("RGB"), Image.open(after).convert("RGB")
    gap, band = 16, 34
    w, h = a.width + b.width + gap, max(a.height, b.height) + band
    canvas = Image.new("RGB", (w, h), "white")
    canvas.paste(a, (0, band))
    canvas.paste(b, (a.width + gap, band))
    draw = ImageDraw.Draw(canvas)
    draw.text((8, 10), f"ANTES  {before.stem}", fill="black")
    draw.text((a.width + gap + 8, 10), "DEPOIS", fill="black")
    scale = min(1.0, 1600 / w)
    if scale < 1:
        canvas = canvas.resize((int(w * scale), int(h * scale)))
    target = out / f"{before.stem}.jpg"
    canvas.save(target, "JPEG", quality=72)
    if print_log:
        buf = io.BytesIO()
        canvas.save(buf, "JPEG", quality=62)
        print(f"===IMG {target.name} BEGIN===")
        print(base64.b64encode(buf.getvalue()).decode())
        print(f"===IMG {target.name} END===")
