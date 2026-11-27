"""Make transparent product cut-outs for the dark store theme (JNPG-R04-UI).

Removes only the white background CONNECTED to the image border (flood fill), so white
parts inside a product are kept. Originals in assets/seed-images/products are never
modified; output goes to assets/seed-images/products-cutout/<same name>.webp.

Usage: python3 scripts/cutout_products.py   (needs Pillow; offline dev tool, not a runtime dependency)
"""
import pathlib
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets/seed-images/products'
OUT = ROOT / 'assets/seed-images/products-cutout'
MARK = (255, 0, 254)
THRESH = 24  # colour distance from pure white treated as background
# White products bleed into a white background at the default threshold. For these, use a
# tight threshold plus a small morphological opening to drop JPEG-noise speckles.
OVERRIDES = {'1vQzf5zk9LvrRhblg3AqvLOx1FL3BHPwQ': {'thresh': 4, 'open': 5}}  # AJAZZ NJ07 (white)


def cutout(path: pathlib.Path, thresh: int = THRESH, open_px: int = 0) -> Image.Image:
    rgb = Image.open(path).convert('RGB')
    w, h = rgb.size
    filled = rgb.copy()
    step = max(1, min(w, h) // 50)
    border = [(x, 0) for x in range(0, w, step)] + [(x, h - 1) for x in range(0, w, step)] + \
             [(0, y) for y in range(0, h, step)] + [(w - 1, y) for y in range(0, h, step)]
    for p in border:
        px = filled.getpixel(p)
        if px != MARK and min(px) >= 255 - thresh:
            ImageDraw.floodfill(filled, p, MARK, thresh=thresh)
    # background mask: pixels changed to MARK
    bg_mask = Image.eval(ImageChops.difference(filled, Image.new('RGB', (w, h), MARK)).convert('L'), lambda v: 255 if v == 0 else 0)
    alpha = ImageChops.invert(bg_mask)
    if open_px:
        alpha = alpha.filter(ImageFilter.MinFilter(open_px)).filter(ImageFilter.MaxFilter(open_px))
    # soften the 1px edge so anti-aliased white fringes fade instead of leaving a halo
    alpha = alpha.filter(ImageFilter.GaussianBlur(0.6))
    out = rgb.convert('RGBA')
    out.putalpha(alpha)
    bbox = alpha.point(lambda v: 255 if v > 8 else 0).getbbox()
    if bbox:
        pad = max(2, int(0.03 * max(w, h)))
        l, t, rr, bb = bbox
        out = out.crop((max(0, l - pad), max(0, t - pad), min(w, rr + pad), min(h, bb + pad)))
    return out


def main() -> None:
    OUT.mkdir(exist_ok=True)
    for p in sorted(SRC.iterdir()):
        if p.suffix.lower() not in ('.jpg', '.jpeg', '.png', '.webp'):
            continue
        o = OVERRIDES.get(p.stem, {})
        img = cutout(p, o.get('thresh', THRESH), o.get('open', 0))
        dest = OUT / (p.stem + '.webp')
        img.save(dest, 'WEBP', quality=90, method=6)
        kept = sum(1 for a in img.getchannel('A').get_flattened_data() if a > 8) / (img.width * img.height)
        print(f'{p.name}\t{img.size}\topaque={kept:.0%}')


if __name__ == '__main__':
    main()
