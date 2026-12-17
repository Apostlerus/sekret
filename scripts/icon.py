# Временный значок прототипа: зелёный квадрат со скруглением и замочной скважиной.
# Запуск: python scripts/icon.py, затем cargo tauri icon src-tauri/icons/source.png
from PIL import Image, ImageDraw

S = 1024
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
d.rounded_rectangle((64, 64, S - 64, S - 64), radius=200, fill=(47, 111, 79, 255))
d.ellipse((S / 2 - 120, 330, S / 2 + 120, 570), fill=(246, 246, 244, 255))
d.polygon([(S / 2 - 70, 520), (S / 2 + 70, 520), (S / 2 + 110, 720), (S / 2 - 110, 720)], fill=(246, 246, 244, 255))
img.save("src-tauri/icons/source.png")
