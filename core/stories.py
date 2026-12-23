"""Kids stories (ages 8-12): short branching scenes with gentle feedback (validation only)."""
import json
from pathlib import Path

CONTENT_DIR = Path(__file__).resolve().parent.parent / "content" / "kids"
LEVELS = ("best", "ok", "risky")
RESERVED_IDS = {"new", "manage", "who"}   # used by the site's routes
DOMAINS = ("digital", "values", "privacy", "wellbeing")
VALUE_KINDS = ("quran", "hadith")


class StoryError(ValueError):
    """Raised when a story file does not follow the expected schema."""


def validate_value(v: dict, where: str) -> None:
    """Religious texts are shown only after verification against a reliable source."""
    if v.get("kind") not in VALUE_KINDS or not v.get("text") or not v.get("source"):
        raise StoryError(f"{where}: نص قيمي ناقص (kind/text/source)")
    if not isinstance(v.get("verified"), bool):
        raise StoryError(f"{where}: verified يجب أن يكون true أو false")
    if v["verified"] and not v.get("verified_date"):
        raise StoryError(f"{where}: النص الموثّق يحتاج verified_date")


def validate_story(story: dict) -> None:
    for key in ("id", "title", "start", "scenes", "topics", "parent_prompts", "reviewed", "domain", "values"):
        if key not in story:
            raise StoryError(f"المفتاح المفقود: {key}")
    if story["id"] in RESERVED_IDS:
        raise StoryError(f"المعرّف محجوز: {story['id']}")
    if story["domain"] not in DOMAINS:
        raise StoryError(f"المجال غير معروف: {story['domain']}")
    for v in story["values"]:
        validate_value(v, story["id"])
    if not isinstance(story["reviewed"], bool):
        raise StoryError("reviewed يجب أن يكون true أو false")
    scenes = story["scenes"]
    if story["start"] not in scenes:
        raise StoryError("مشهد البداية غير موجود")
    for sid, scene in scenes.items():
        if scene.get("end"):
            if not scene.get("lesson"):
                raise StoryError(f"{sid}: النهاية تحتاج درسًا")
            continue
        choices = scene.get("choices", [])
        if len(choices) < 2:
            raise StoryError(f"{sid}: المشهد يحتاج خيارين على الأقل")
        for ch in choices:
            if ch.get("level") not in LEVELS:
                raise StoryError(f"{sid}: مستوى غير معروف {ch.get('level')}")
            if ch.get("next") not in scenes:
                raise StoryError(f"{sid}: خيار يشير إلى مشهد غير موجود")
            if not ch.get("feedback"):
                raise StoryError(f"{sid}: كل خيار يحتاج تعليقًا")
        if not any(ch["level"] == "best" for ch in choices):
            raise StoryError(f"{sid}: يجب أن يوجد خيار أفضل واحد على الأقل")
    if not any(s.get("end") for s in scenes.values()):
        raise StoryError("القصة بلا نهاية")


def load_stories(directory: Path = CONTENT_DIR) -> list:
    stories = []
    for path in sorted(directory.glob("*.json")):
        with open(path, encoding="utf-8") as f:
            story = json.load(f)
        validate_story(story)
        stories.append(story)
    ids = [s["id"] for s in stories]
    if len(ids) != len(set(ids)):
        raise StoryError("معرّفات القصص يجب أن تكون فريدة")
    return stories


def unverified_values(stories: list) -> list:
    return [(s["id"], v["text"]) for s in stories for v in s["values"] if not v["verified"]]
