"""Render the five original, silent teaching clips. Requires Pillow + ffmpeg."""
from math import sin, pi
from pathlib import Path
from subprocess import Popen, PIPE
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parents[1] / "client/public/media/assistant-tablet"
OUT.mkdir(parents=True, exist_ok=True)
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
title_font = ImageFont.truetype(FONT, 24)
text_font = ImageFont.truetype(FONT, 17)
ink, blue, surface, line = "#142d46", "#205f81", "#edf4fa", "#a4bdd1"
variants = {
    "team": ("Convite e pausa", "Tela voltada para a equipe"),
    "scene": ("Uma cena por vez", "Passe só quando a pessoa estiver pronta"),
    "draw": ("Área de traço livre", "Aceite indicação sem toque"),
    "choice": ("Escolha por indicação", "Sem certo ou errado"),
    "order": ("Duas ações em sequência", "Aceite outra ordem ou passar"),
}
for name, (title, caption) in variants.items():
    out = OUT / (name + ".mp4")
    ff = Popen(["ffmpeg", "-hide_banner","-loglevel","error","-y", "-f","rawvideo",
        "-pix_fmt","rgb24","-s","512x288","-r","12","-i","-","-an","-c:v","libx264",
        "-profile:v","baseline","-level","3.0","-pix_fmt","yuv420p","-movflags","+faststart",str(out)], stdin=PIPE)
    for frame in range(60):
        image = Image.new("RGB",(512,288),surface)
        d = ImageDraw.Draw(image)
        d.text((256,27),title,font=title_font,fill=ink,anchor="mm")
        d.text((256,260),caption,font=text_font,fill=ink,anchor="mm")
        d.rounded_rectangle((46,56,466,232),radius=18,fill="white",outline=line,width=2)
        def card(x, letter, active=False):
            d.rounded_rectangle((x-43,101,x+43,187),16,fill=surface,outline=blue if active else line,width=4 if active else 2)
            d.text((x,144),letter,font=title_font,fill=ink,anchor="mm")
        def dot(x,y):
            d.ellipse((x-10,y-10,x+10,y+10),fill=blue,outline="white",width=2)
        if name == "team":
            phase = frame >= 26
            d.ellipse((108,99,194,185),fill=surface,outline=line,width=2)
            d.ellipse((129,127,138,136),fill=ink)
            d.ellipse((160,127,169,136),fill=ink)
            d.arc((134,134,166,160),0,180,fill=blue,width=3)
            card(316,"Ⅱ" if phase else "Oi",phase)
            d.text((316,206),"Aguarde" if phase else "Convide",font=text_font,fill=ink,anchor="mm")
        elif name == "scene":
            second = frame >= 29
            card(237,"B" if second else "A")
            d.rounded_rectangle((310,166,407,205),10,fill=surface,outline=line,width=2)
            d.text((358,185),"Próxima",font=text_font,fill=ink,anchor="mm")
            if 21<=frame<33: dot(394,201)
        elif name == "draw":
            d.rounded_rectangle((89,87,423,199),14,fill=surface,outline=line,width=2)
            count = max(0,min(frame-10,31))
            points = [(112+i*8,147+23*sin(i*pi/19)) for i in range(count)]
            if len(points)>1:
                d.line(points,fill=blue,width=5)
                dot(*points[-1])
        elif name == "choice":
            card(166,"A")
            card(346,"B",frame>=29)
            if 20<=frame<34: dot(353,155)
        else:
            card(149,"A",frame>=23); card(256,"B"); card(363,"C",frame>=38)
            d.text((256,205),"A  →  C" if frame>=38 else "A" if frame>=23 else "Escolha",font=text_font,fill=ink,anchor="mm")
            if 18<=frame<27: dot(149,160)
            if 33<=frame<42: dot(363,160)
        assert ff.stdin is not None
        ff.stdin.write(image.tobytes())
    ff.stdin.close()
    if ff.wait() != 0: raise SystemExit(f"ffmpeg falhou: {name}")
