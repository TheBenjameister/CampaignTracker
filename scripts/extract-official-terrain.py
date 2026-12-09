"""Extract reusable 11th-edition terrain sprites from official Event Companion pages.

Source PDF:
https://assets.warhammer-community.com/eng_12-06_warhammer40000_event_companion-s3bfb5f9s1-ivswuij3fo.pdf

Render pages 9 and 10 at 144 DPI before running this script. The crop boxes are
deliberately fixed so the output remains reproducible and can be visually audited.
"""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageOps
import random


ROOT = Path(__file__).resolve().parents[1]
SOURCE_DIR = ROOT / "tmp" / "pdfs" / "event-pages"
OUTPUT_DIR = ROOT / "assets" / "deployments" / "official-terrain"


SPRITES = [
    {
        "name": "polygon-ab",
        "page": "page-09.png",
        "crop": (502, 938, 691, 1105),
        "size": (240, 345),
        "shape": "triangle",
        "heals": [],
    },
    {
        "name": "large-cd",
        "page": "page-10.png",
        "crop": (310, 924, 428, 1115),
        "size": (210, 345),
        "shape": "rectangle",
        "heals": [],
    },
    {
        "name": "large-efgh",
        "page": "page-10.png",
        "crop": (549, 652, 740, 780),
        "size": (210, 345),
        "shape": "rectangle",
        "rotate": 90,
        "heals": [],
    },
    {
        "name": "medium-capacitor-a",
        "page": "page-10.png",
        "crop": (468, 784, 598, 883),
        "size": (180, 120),
        "shape": "rectangle",
        "heals": [],
    },
    {
        "name": "medium-capacitor-b",
        "page": "page-09.png",
        "crop": (375, 883, 452, 1008),
        "size": (180, 120),
        "shape": "rectangle",
        "rotate": 90,
        "heals": [(45, 96, 77, 125)],
    },
    {
        "name": "long-mixed-a",
        "page": "page-09.png",
        "crop": (282, 760, 450, 829),
        "size": (300, 75),
        "shape": "rectangle",
        "heals": [],
    },
    {
        "name": "long-mixed-b",
        "page": "page-09.png",
        "crop": (744, 1215, 910, 1283),
        "size": (300, 75),
        "shape": "rectangle",
        "heals": [],
    },
    {
        "name": "short-barricade",
        "page": "page-09.png",
        "crop": (774, 1012, 860, 1061),
        "size": (180, 60),
        "shape": "rectangle",
        "heals": [],
    },
    {
        "name": "short-pylons",
        "page": "page-09.png",
        "crop": (324, 977, 407, 1028),
        "size": (180, 60),
        "shape": "rectangle",
        "heals": [],
    },
]


def texture_patch(size: tuple[int, int], seed: int) -> Image.Image:
    """Create a restrained neutral mat patch to cover source mission icons."""
    random.seed(seed)
    width, height = size
    image = Image.new("RGBA", size, (191, 194, 188, 255))
    pixels = image.load()
    for y in range(height):
        for x in range(width):
            variation = random.randint(-9, 9)
            pixels[x, y] = (
                max(0, min(255, 191 + variation)),
                max(0, min(255, 194 + variation)),
                max(0, min(255, 188 + variation)),
                255,
            )
    image = image.filter(ImageFilter.GaussianBlur(radius=0.65))
    draw = ImageDraw.Draw(image, "RGBA")
    for x in range(0, width, 18):
        draw.line((x, 0, x, height), fill=(117, 125, 119, 45), width=1)
    for y in range(0, height, 18):
        draw.line((0, y, width, y), fill=(117, 125, 119, 45), width=1)
    return image


def extract_sprite(definition: dict, seed: int) -> None:
    source = Image.open(SOURCE_DIR / definition["page"]).convert("RGBA")
    crop = source.crop(definition["crop"])

    for heal_index, box in enumerate(definition.get("heals", [])):
        patch = texture_patch((box[2] - box[0], box[3] - box[1]), seed * 10 + heal_index)
        crop.alpha_composite(patch, (box[0], box[1]))

    pixels = crop.load()
    for pixel_y in range(crop.height):
        for pixel_x in range(crop.width):
            red, green, blue, alpha = pixels[pixel_x, pixel_y]
            is_red_zone = red > 105 and green < 75 and blue < 80
            is_blue_zone = blue > 70 and red < 75 and green < 125
            if is_red_zone or is_blue_zone:
                pixels[pixel_x, pixel_y] = (red, green, blue, 0)

    if definition.get("rotate"):
        crop = crop.rotate(definition["rotate"], expand=True, resample=Image.Resampling.BICUBIC)

    crop = ImageOps.fit(crop, definition["size"], method=Image.Resampling.LANCZOS)

    if definition["shape"] == "triangle":
        mask = Image.new("L", crop.size, 0)
        draw = ImageDraw.Draw(mask)
        draw.polygon([(0, crop.height), (crop.width, crop.height), (crop.width, 0)], fill=255)
        crop.putalpha(mask.filter(ImageFilter.GaussianBlur(radius=0.55)))

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    crop.save(OUTPUT_DIR / f"{definition['name']}.png", optimize=True)


for sprite_index, sprite in enumerate(SPRITES, start=1):
    extract_sprite(sprite, sprite_index)

print(f"Extracted {len(SPRITES)} official terrain sprites to {OUTPUT_DIR}")
