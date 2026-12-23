# Значок Секретницы: сундук с замком на зелёной плашке.
# Рисуем в 4 раза крупнее и уменьшаем — так края гладкие.
# После общей генерации через cargo tauri icon восстановить значки Windows: node scripts/windows-icons.mjs
from PIL import Image, ImageDraw

K = 4
S = 1024 * K
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)


def box(x0, y0, x1, y1, radius=0, **kw):
    if "width" in kw:
        kw["width"] *= K
    d.rounded_rectangle((x0 * K, y0 * K, x1 * K, y1 * K), radius=radius * K, **kw)


GREEN = (47, 111, 79, 255)
WOOD = (176, 106, 52, 255)
WOOD_DARK = (132, 74, 33, 255)
GOLD = (236, 190, 74, 255)
GOLD_DARK = (176, 132, 36, 255)
INK = (60, 36, 16, 255)

# Плашка
box(64, 64, 960, 960, radius=200, fill=GREEN)

# Корпус и крышка
box(196, 470, 828, 800, radius=36, fill=WOOD)
box(196, 290, 828, 500, radius=110, fill=WOOD_DARK)
# Щель между крышкой и корпусом
box(196, 478, 828, 502, radius=6, fill=INK)

# Оковка: две полосы и низ
for x in (236, 724):
    box(x, 300, x + 64, 790, radius=12, fill=GOLD)
box(196, 760, 828, 800, radius=24, fill=GOLD_DARK)

# Замок по центру
box(432, 420, 592, 600, radius=28, fill=GOLD, outline=GOLD_DARK, width=10)
# Скважина
cx = 512
d.ellipse(((cx - 26) * K, 470 * K, (cx + 26) * K, 522 * K), fill=INK)
d.polygon([((cx - 16) * K, 508 * K), ((cx + 16) * K, 508 * K), ((cx + 24) * K, 566 * K), ((cx - 24) * K, 566 * K)], fill=INK)

img = img.resize((1024, 1024), Image.LANCZOS)
img.save("src-tauri/icons/source.png")
