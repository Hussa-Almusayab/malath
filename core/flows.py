"""Rescue flows: decision trees that end in a step-by-step action plan (validation only)."""
import json
from pathlib import Path

CONTENT_DIR = Path(__file__).resolve().parent.parent / "content" / "rescue"


class FlowError(ValueError):
    """Raised when a flow file does not follow the expected schema."""


def validate_reference(ref: dict, where: str) -> None:
    if not ref.get("name"):
        raise FlowError(f"{where}: مرجع بلا اسم")
    kind = ref.get("kind", "official")
    if kind not in ("generic", "official"):
        raise FlowError(f"{where}: نوع المرجع غير معروف {kind}")
    url = ref.get("url")
    if url and not url.startswith("https://"):
        raise FlowError(f"{where}: الروابط يجب أن تبدأ بـ https://")
    if kind == "official" and ref.get("verified"):
        if not url or not ref.get("verified_date"):
            raise FlowError(f"{where}: المرجع الموثّق يحتاج url وverified_date")


def validate_flow(flow: dict) -> None:
    for key in ("id", "title", "start", "nodes"):
        if key not in flow:
            raise FlowError(f"المفتاح المفقود: {key}")
    nodes = flow["nodes"]
    if flow["start"] not in nodes:
        raise FlowError("عقدة البداية غير موجودة")
    for nid, node in nodes.items():
        where = f"{flow['id']}:{nid}"
        if node.get("type") == "question":
            if len(node.get("options", [])) < 2:
                raise FlowError(f"{where}: السؤال يحتاج خيارين على الأقل")
            for opt in node["options"]:
                if opt.get("next") not in nodes:
                    raise FlowError(f"{where}: خيار يشير إلى عقدة غير موجودة")
        elif node.get("type") == "result":
            if not node.get("title") or not node.get("now"):
                raise FlowError(f"{where}: النتيجة تحتاج عنوانًا وخطوات «now»")
            for ref in node.get("references", []):
                validate_reference(ref, where)
        else:
            raise FlowError(f"{where}: نوع العقدة غير معروف")
    seen, stack = set(), set()

    def visit(nid):
        if nid in stack:
            raise FlowError(f"{flow['id']}: دورة في المسار عند {nid}")
        if nid in seen:
            return
        stack.add(nid)
        seen.add(nid)
        for opt in nodes[nid].get("options", []):
            visit(opt["next"])
        stack.discard(nid)

    visit(flow["start"])
    unreachable = set(nodes) - seen
    if unreachable:
        raise FlowError(f"{flow['id']}: عقد غير قابلة للوصول {sorted(unreachable)}")


def load_flows(directory: Path = CONTENT_DIR) -> list:
    flows = []
    for path in sorted(directory.glob("*.json")):
        with open(path, encoding="utf-8") as f:
            flow = json.load(f)
        validate_flow(flow)
        flows.append(flow)
    ids = [f["id"] for f in flows]
    if len(ids) != len(set(ids)):
        raise FlowError("معرّفات المسارات يجب أن تكون فريدة")
    return flows


def is_unverified(ref: dict) -> bool:
    return ref.get("kind", "official") == "official" and not ref.get("verified")


def unverified_references(flows: list) -> list:
    out = []
    for flow in flows:
        for nid, node in flow["nodes"].items():
            for ref in node.get("references", []):
                if is_unverified(ref):
                    out.append((flow["id"], nid, ref["name"]))
    return out
