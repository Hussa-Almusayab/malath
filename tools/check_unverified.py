"""List official references that are not verified yet (run before every public release)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from core.flows import load_flows, unverified_references  # noqa: E402
from core.stories import load_stories, unverified_values  # noqa: E402

pending = unverified_references(load_flows())
for flow_id, node_id, name in pending:
    print(f"[غير موثّق] {flow_id}:{node_id}  {name}")
values = unverified_values(load_stories())
for story_id, text in values:
    print(f"[نص شرعي غير موثّق] {story_id}: {text}")
print(f"\nالمراجع الرسمية: {len(pending)} · النصوص الشرعية: {len(values)}")
raise SystemExit(1 if (pending or values) else 0)
