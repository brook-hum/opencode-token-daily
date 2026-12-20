from PIL import Image, ImageDraw, ImageFont
import os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "icon.ico")
SIZE = 256
img = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
d = ImageDraw.Draw(img)

# rounded coral square
r = 56
d.rounded_rectangle([8, 8, SIZE - 8, SIZE - 8], radius=r, fill=(217, 104, 66, 255))

# white code brackets
f = None
for cand in (r"C:\Windows\Fonts\seguisb.ttf", r"C:\Windows\Fonts\arialbd.ttf"):
    if os.path.exists(cand):
        f = ImageFont.truetype(cand, 120)
        break
if f is None:
    f = ImageFont.load_default()

text = "{}"
bbox = d.textbbox((0, 0), text, font=f)
tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
d.text(((SIZE - tw) / 2 - bbox[0], (SIZE - th) / 2 - bbox[1]), text, font=f, fill=(255, 255, 255, 255))

img.save(OUT, sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
print("icon saved:", OUT, os.path.getsize(OUT))
