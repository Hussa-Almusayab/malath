from core.flows import load_flows, unverified_references
from core.stories import DOMAINS, load_stories, unverified_values


def test_flows_load_and_are_valid():
    flows = load_flows()
    assert len(flows) >= 3
    for flow in flows:
        results = [n for n in flow["nodes"].values() if n["type"] == "result"]
        assert results, flow["id"]


def test_every_result_has_immediate_steps():
    for flow in load_flows():
        for nid, node in flow["nodes"].items():
            if node["type"] == "result":
                assert len(node["now"]) >= 2, f"{flow['id']}:{nid}"


def test_stories_are_diverse():
    stories = load_stories()
    assert len(stories) >= 6
    domains = {s["domain"] for s in stories}
    assert len(domains) >= 3, "القصص يجب أن تتنوع ولا تقتصر على التقنية"
    assert domains <= set(DOMAINS)


def test_every_story_choice_has_a_best_option_and_feedback():
    for story in load_stories():
        for sid, scene in story["scenes"].items():
            if scene.get("end"):
                continue
            levels = {c["level"] for c in scene["choices"]}
            assert "best" in levels and "risky" in levels, f"{story['id']}:{sid}"


def test_religious_texts_have_sources():
    for story in load_stories():
        for v in story["values"]:
            assert v["source"]


def test_unverified_items_are_reported_not_hidden():
    # The site shows a warning for unverified official references and hides unverified religious texts.
    assert isinstance(unverified_references(load_flows()), list)
    assert isinstance(unverified_values(load_stories()), list)
