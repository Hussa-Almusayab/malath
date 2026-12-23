"""Validate content, bundle it, and generate the deployable site/ folder.

Usage:  python tools/build.py            (writes ./site)
        python tools/build.py --check    (fails if ./site is out of date)
"""
import hashlib
import html
import json
import shutil
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import config  # noqa: E402
from core.flows import load_flows, unverified_references  # noqa: E402
from core.stories import load_stories  # noqa: E402

TEXT_SUFFIXES = {".html", ".css", ".js", ".svg", ".txt", ".webmanifest", ""}
MANIFEST_ICONS = [
    {"src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
    {"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
    {"src": "icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
]


def make_bundle() -> dict:
    return {
        "meta": {
            "app_name": config.APP_NAME, "app_name_en": config.APP_NAME_EN,
            "tagline": config.TAGLINE, "disclaimer": config.DISCLAIMER,
            "issues_url": config.ISSUES_URL,
            "sections": [[k, v] for k, v in config.RESULT_SECTIONS.items()],
        },
        "rescue": load_flows(),
        "kids": load_stories(),
    }


def build(out_dir: Path) -> None:
    bundle = make_bundle()
    bundle_text = json.dumps(bundle, ensure_ascii=False, indent=1) + "\n"
    web = ROOT / "web"
    digest = hashlib.sha256(bundle_text.encode("utf-8"))
    for path in sorted(web.rglob("*")):
        if path.is_file():
            # text is normalised so Windows (CRLF) and Linux (LF) produce the same cache version
            data = path.read_text(encoding="utf-8").encode("utf-8") if path.suffix in TEXT_SUFFIXES else path.read_bytes()
            digest.update(data)
    version = digest.hexdigest()[:10]

    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True)
    subs = {
        "{{APP_NAME}}": config.APP_NAME, "{{APP_NAME_EN}}": config.APP_NAME_EN,
        "{{TAGLINE}}": config.TAGLINE, "{{DISCLAIMER}}": config.DISCLAIMER,
        "{{CACHE_VERSION}}": version,
    }
    for path in sorted(web.rglob("*")):
        if not path.is_file():
            continue
        target = out_dir / path.relative_to(web)
        target.parent.mkdir(parents=True, exist_ok=True)
        if path.suffix in TEXT_SUFFIXES:
            text = path.read_text(encoding="utf-8")
            for key, value in subs.items():
                text = text.replace(key, html.escape(value) if path.suffix == ".html" else value)
            target.write_text(text, encoding="utf-8", newline="\n")
        else:
            shutil.copyfile(path, target)
    (out_dir / "data").mkdir(exist_ok=True)
    (out_dir / "data" / "content.json").write_text(bundle_text, encoding="utf-8", newline="\n")
    manifest = {
        "name": f"{config.APP_NAME} | {config.APP_NAME_EN}", "short_name": config.APP_NAME,
        "description": config.TAGLINE, "lang": "ar", "dir": "rtl",
        "start_url": "./", "scope": "./", "display": "standalone",
        "background_color": config.BACKGROUND_COLOR, "theme_color": config.THEME_COLOR,
        "icons": MANIFEST_ICONS,
    }
    (out_dir / "manifest.webmanifest").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


def trees_equal(a: Path, b: Path) -> list:
    diffs = []
    names_a = {p.relative_to(a) for p in a.rglob("*") if p.is_file()}
    names_b = {p.relative_to(b) for p in b.rglob("*") if p.is_file()}
    for name in sorted(names_a ^ names_b):
        diffs.append(f"ملف موجود في طرف واحد: {name}")
    for name in sorted(names_a & names_b):
        if (a / name).read_bytes() != (b / name).read_bytes():
            diffs.append(f"اختلاف في: {name}")
    return diffs


def main(argv) -> int:
    site = ROOT / "site"
    if "--check" in argv:
        with tempfile.TemporaryDirectory() as tmp:
            fresh = Path(tmp) / "site"
            build(fresh)
            diffs = trees_equal(fresh, site) if site.exists() else ["مجلد site غير موجود"]
        if diffs:
            print("مجلد site قديم، شغّلي: python tools/build.py")
            print("\n".join(diffs))
            return 1
        print("site محدّث")
        return 0
    build(site)
    print(f"تم البناء: {site}")
    print(f"مراجع رسمية لم يُتحقق منها بعد: {len(unverified_references(load_flows()))}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
