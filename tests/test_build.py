import json
import re
import tempfile
from pathlib import Path

from tools.build import ROOT, build, trees_equal

SITE = ROOT / "site"


def test_site_is_up_to_date():
    with tempfile.TemporaryDirectory() as tmp:
        fresh = Path(tmp) / "site"
        build(fresh)
        assert trees_equal(fresh, SITE) == [], "شغّلي: python tools/build.py"


def test_manifest_icons_exist():
    manifest = json.loads((SITE / "manifest.webmanifest").read_text(encoding="utf-8"))
    assert manifest["dir"] == "rtl" and manifest["lang"] == "ar"
    assert any(i["purpose"] == "maskable" for i in manifest["icons"])
    for icon in manifest["icons"]:
        assert (SITE / icon["src"]).is_file(), icon["src"]


def test_html_references_exist():
    html = (SITE / "index.html").read_text(encoding="utf-8")
    for ref in re.findall(r'(?:src|href)="([^"#][^"]*)"', html):
        if ref.startswith(("http", "mailto")):
            raise AssertionError(f"مورد خارجي: {ref}")
        assert (SITE / ref).is_file(), ref


def test_service_worker_precache_list_exists():
    sw = (SITE / "sw.js").read_text(encoding="utf-8")
    block = re.search(r"var ASSETS = \[(.*?)\];", sw, re.S).group(1)
    for name in re.findall(r"'([^']+)'", block):
        if name != "./":
            assert (SITE / name).is_file(), name


def test_app_images_exist():
    js = (SITE / "app.js").read_text(encoding="utf-8")
    for name in re.findall(r"'(brand/[^']+)'", js):
        assert (SITE / name.split("'")[0]).exists() or "lantern-" in name
    for mood in ("smile", "proud", "think", "sad"):
        assert (SITE / "brand" / f"lantern-{mood}.png").is_file()
