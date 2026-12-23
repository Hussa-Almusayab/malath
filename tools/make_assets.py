"""Generate web icons and mascot images from the designer's source PNGs in brand/source/.

Needs: pip install pillow numpy scipy.  Run:  python tools/make_assets.py  then  python tools/build.py
The originals are never modified. Re-run this whenever you replace a source file.
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "brand" / "source"
BRAND = ROOT / "web" / "brand"
ICONS = ROOT / "web" / "icons"
GREEN = (15, 92, 77)       # #0F5C4D  (the logo's own green)
SAND = (244, 235, 217)     # #F4EBD9
MOODS = ("smile", "proud", "think", "sad")


def crop_alpha(im: Image.Image) -> Image.Image:
    return im.crop(im.getchannel("A").getbbox())


def fit_height(im: Image.Image, height: int) -> Image.Image:
    return im.resize((round(im.width * height / im.height), height), Image.LANCZOS)


def build_icon_art(logo: Image.Image) -> Image.Image:
    """Remove the name from the logo and re-centre/enlarge the flame inside the arch."""
    arr = np.array(logo.convert("RGBA"))
    diff = (np.abs(arr[..., :3].astype(int) - np.array(GREEN)).sum(axis=2) > 60) & (arr[..., 3] > 200)
    labels, _ = ndi.label(diff)
    flame = np.zeros(diff.shape, bool)
    text = np.zeros(diff.shape, bool)
    for i, sl in enumerate(ndi.find_objects(labels), 1):
        x0, y0, x1, y1 = sl[1].start, sl[0].start, sl[1].stop, sl[0].stop
        size = int((labels[sl] == i).sum())
        if size < 300:
            continue
        inside = labels[sl] == i
        if 300 <= y0 and y1 <= 660 and x0 >= 380 and x1 <= 640:        # flame pieces
            flame[sl] |= inside
        elif y0 >= 670 and 340 <= x0 and x1 <= 700:                     # the name
            text[sl] |= inside
    flame_d = ndi.binary_dilation(flame, iterations=3)
    text_d = ndi.binary_dilation(text, iterations=3)
    fy, fx = np.where(flame_d)
    fbox = (fx.min(), fy.min(), fx.max() + 1, fy.max() + 1)
    piece = np.array(logo.convert("RGBA"))[fbox[1]:fbox[3], fbox[0]:fbox[2]].copy()
    piece[~flame_d[fbox[1]:fbox[3], fbox[0]:fbox[2]]] = (0, 0, 0, 0)
    out = arr.copy()
    out[flame_d | text_d, :3] = GREEN
    art = Image.fromarray(out, "RGBA")
    flame_img = Image.fromarray(piece, "RGBA")
    scale = 1.25
    flame_img = flame_img.resize((round(flame_img.width * scale), round(flame_img.height * scale)), Image.LANCZOS)
    cx, cy = 512, 562                                                     # optical centre of the arch interior
    art.alpha_composite(flame_img, (cx - flame_img.width // 2, cy - flame_img.height // 2))
    return crop_alpha(art)


def square_icon(art: Image.Image, size: int, fill: float) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), GREEN + (255,))
    scaled = fit_height(art, round(size * fill))
    canvas.alpha_composite(scaled, ((size - scaled.width) // 2, (size - scaled.height) // 2))
    return canvas


def main() -> None:
    BRAND.mkdir(parents=True, exist_ok=True)
    ICONS.mkdir(parents=True, exist_ok=True)
    for mood in MOODS:
        im = crop_alpha(Image.open(SRC / f"lantern-{mood}.png").convert("RGBA"))
        fit_height(im, 360).save(BRAND / f"lantern-{mood}.png", optimize=True)

    logo = Image.open(SRC / "logo-source.png").convert("RGBA")
    full = crop_alpha(logo)
    fit_height(full, 512).save(BRAND / "logo-full.png", optimize=True)

    art = build_icon_art(logo)
    fit_height(art, 192).save(BRAND / "logo-icon.png", optimize=True)
    square_icon(art, 512, 0.94).convert("RGB").save(ICONS / "icon-512.png", optimize=True)
    square_icon(art, 192, 0.94).convert("RGB").save(ICONS / "icon-192.png", optimize=True)
    square_icon(art, 512, 0.74).convert("RGB").save(ICONS / "maskable-512.png", optimize=True)   # keeps the safe zone
    square_icon(art, 180, 0.90).convert("RGB").save(ICONS / "apple-touch-180.png", optimize=True)
    square_icon(art, 32, 0.98).convert("RGB").save(ICONS / "favicon-32.png", optimize=True)
    square_icon(art, 16, 0.98).convert("RGB").save(ICONS / "favicon-16.png", optimize=True)

    card = Image.new("RGBA", (1200, 630), SAND + (255,))
    lantern = fit_height(Image.open(BRAND / "lantern-proud.png"), 470)
    mark = fit_height(full, 470)
    card.alpha_composite(lantern, (170, 80))
    card.alpha_composite(mark, (1200 - 170 - mark.width, 80))
    card.convert("RGB").save(BRAND / "social-preview.png", optimize=True)
    print("assets written")


if __name__ == "__main__":
    main()
