"""Prepare the Owner-approved hero banner (assets/brand/hero-banner-original.png, kept unchanged).

The approved image has carousel arrows, slide dots and a search bar painted into it. The live site
draws real, working versions of those, so the painted ones are removed here (each box is refilled by
interpolating the pixels on its left and right edges, row by row) to avoid duplicated controls.
Output: apps/web/public/brand/hero-banner.webp at the ORIGINAL resolution (no upscaling).
Usage: python3 scripts/prepare_hero_banner.py
"""
import pathlib
from PIL import Image, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets/brand/hero-banner-original.png'
OUT = ROOT / 'apps/web/public/brand/hero-banner.webp'
# (left, top, right, bottom) in source pixels (1257x430)
BOXES = {
    'prev-arrow': (8, 176, 64, 224),
    'next-arrow': (1194, 176, 1250, 224),
    'dots': (590, 404, 670, 426),
    'search-bar': (92, 340, 638, 393),
}


def refill(im: Image.Image, box):
    l, t, r, b = box
    px = im.load()
    for y in range(t, b):
        a, c = px[l - 1, y], px[r, y]
        w = r - l
        for x in range(l, r):
            k = (x - l + 1) / (w + 1)
            px[x, y] = tuple(round(a[i] * (1 - k) + c[i] * k) for i in range(3))
    # soften seams slightly
    region = im.crop((l - 2, t - 2, r + 2, b + 2)).filter(ImageFilter.GaussianBlur(1.2))
    im.paste(region, (l - 2, t - 2))


def main():
    im = Image.open(SRC).convert('RGB')
    for box in BOXES.values():
        refill(im, box)
    im.save(OUT, 'WEBP', quality=92, method=6)
    print(OUT, im.size)


if __name__ == '__main__':
    main()
