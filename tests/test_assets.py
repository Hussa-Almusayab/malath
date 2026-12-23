from PIL import Image

from tools.build import ROOT

WEB = ROOT / "web"


def test_icon_sizes():
    expected = {"icon-512.png": 512, "icon-192.png": 192, "maskable-512.png": 512, "apple-touch-180.png": 180,
                "favicon-32.png": 32, "favicon-16.png": 16}
    for name, size in expected.items():
        assert Image.open(WEB / "icons" / name).size == (size, size), name


def test_brand_images_are_small_enough_for_mobile():
    for path in (WEB / "brand").glob("*.png"):
        assert path.stat().st_size < 250_000, f"{path.name} كبير جدًا للجوال"


def test_lanterns_are_transparent_and_same_height():
    heights = set()
    for mood in ("smile", "proud", "think", "sad"):
        im = Image.open(WEB / "brand" / f"lantern-{mood}.png")
        assert im.mode == "RGBA"
        heights.add(im.height)
    assert len(heights) == 1


def test_source_files_are_kept():
    for name in ("logo-source.png", "lantern-smile.png", "lantern-proud.png", "lantern-think.png", "lantern-sad.png"):
        assert (ROOT / "brand" / "source" / name).is_file()
