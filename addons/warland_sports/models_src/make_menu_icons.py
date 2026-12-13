"""Create the small, pixel-aligned symbols used by the sports menu."""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "resource_packs" / "textures" / "items"
INK = "#182a36"
PALE = "#e4eee8"
BLUE = "#4b94bd"
LIGHT_BLUE = "#87c9df"
GREEN = "#5c995c"
GOLD = "#e4b65b"
RED = "#cf5350"


def draw_icon(name, paint):
    image = Image.new("RGBA", (16, 16))
    paint(ImageDraw.Draw(image))
    image.resize((32, 32), Image.Resampling.NEAREST).save(OUT / f"menu_{name}.png")


def controls(d):
    d.polygon([(4, 4), (11, 4), (13, 5), (15, 10), (14, 12), (12, 12), (10, 10), (5, 10), (3, 12), (1, 12), (0, 10), (2, 5)], fill=INK)
    d.polygon([(4, 5), (11, 5), (12, 6), (14, 10), (13, 11), (11, 9), (4, 9), (2, 11), (1, 10), (3, 6)], fill=PALE)
    d.rectangle((3, 7, 6, 7), fill=INK)
    d.rectangle((4, 6, 5, 8), fill=INK)
    d.point((10, 7), fill=BLUE)
    d.point((12, 8), fill=RED)


def field(d):
    d.rectangle((1, 3, 14, 12), fill=INK)
    d.rectangle((2, 4, 13, 11), fill=GREEN)
    d.rectangle((3, 5, 12, 10), outline=PALE)
    d.line((7, 5, 7, 10), fill=PALE)
    d.point((8, 7), fill=PALE)
    d.line((3, 6, 4, 6), fill=PALE)
    d.line((11, 9, 12, 9), fill=PALE)


def timer(d):
    d.rectangle((6, 1, 9, 2), fill=INK)
    d.polygon([(5, 3), (10, 3), (12, 5), (13, 7), (13, 10), (11, 12), (10, 13), (5, 13), (3, 11), (2, 9), (2, 7), (3, 5)], fill=INK)
    d.polygon([(5, 4), (10, 4), (12, 6), (12, 10), (10, 12), (5, 12), (3, 10), (3, 6)], fill=PALE)
    d.line((7, 5, 7, 8, 10, 9), fill=BLUE, width=1)
    d.rectangle((6, 14, 9, 14), fill=GOLD)


def compass(d):
    d.polygon([(5, 1), (10, 1), (13, 4), (14, 6), (14, 9), (11, 13), (9, 14), (6, 14), (2, 11), (1, 9), (1, 6), (4, 2)], fill=INK)
    d.polygon([(5, 2), (10, 2), (13, 5), (13, 10), (10, 13), (5, 13), (2, 10), (2, 5)], fill=PALE)
    d.polygon([(10, 4), (8, 9), (5, 11), (7, 6)], fill=RED)
    d.line((6, 10, 9, 5), fill=BLUE)


def movement(d):
    d.polygon([(1, 4), (4, 3), (6, 4), (7, 6), (6, 8), (3, 9), (1, 8)], fill=INK)
    d.polygon([(2, 5), (4, 4), (5, 5), (6, 7), (4, 8), (2, 7)], fill=BLUE)
    d.polygon([(7, 10), (10, 9), (12, 10), (12, 12), (10, 13), (7, 13), (6, 12)], fill=INK)
    d.rectangle((8, 10, 10, 12), fill=LIGHT_BLUE)
    d.line((9, 3, 13, 3), fill=GOLD)
    d.line((12, 2, 14, 3, 12, 4), fill=GOLD)


def toggle(d, enabled):
    d.rounded_rectangle((1, 4, 14, 11), radius=3, fill=INK)
    d.rounded_rectangle((2, 5, 13, 10), radius=2, fill=GREEN if enabled else "#74858a")
    x = 9 if enabled else 3
    d.rectangle((x, 6, x + 3, 9), fill=PALE)


def pin(d):
    d.polygon([(5, 2), (10, 2), (12, 4), (12, 7), (10, 10), (8, 13), (7, 14), (5, 11), (3, 8), (3, 4)], fill=INK)
    d.polygon([(5, 3), (10, 3), (11, 4), (11, 7), (9, 10), (7, 12), (4, 7), (4, 4)], fill=RED)
    d.rectangle((6, 5, 9, 7), fill=PALE)


def arrow(d, right):
    points = [(3, 6), (9, 6), (9, 3), (14, 8), (9, 13), (9, 10), (3, 10)]
    if not right:
        points = [(15 - x, y) for x, y in points]
    d.polygon(points, fill=INK)
    points = [(4, 7), (10, 7), (10, 5), (12, 8), (10, 11), (10, 9), (4, 9)]
    if not right:
        points = [(15 - x, y) for x, y in points]
    d.polygon(points, fill=PALE)


def exit_door(d):
    d.rectangle((3, 1, 11, 14), fill=INK)
    d.rectangle((4, 2, 10, 13), fill="#a47a50")
    d.rectangle((5, 3, 9, 12), fill="#d4ad78")
    d.point((8, 8), fill=INK)
    d.line((8, 10, 14, 10), fill=INK, width=3)
    d.line((9, 10, 14, 10), fill=PALE)
    d.polygon([(12, 7), (15, 10), (12, 13)], fill=PALE)


for name, paint in {
    "controls": controls, "field": field, "timer": timer, "compass": compass, "movement": movement,
    "enabled": lambda d: toggle(d, True), "disabled": lambda d: toggle(d, False),
    "location": pin, "previous": lambda d: arrow(d, False),
    "next": lambda d: arrow(d, True), "exit": exit_door,
}.items():
    draw_icon(name, paint)
