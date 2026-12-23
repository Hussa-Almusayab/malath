import copy

import pytest

from core.flows import FlowError, validate_flow, validate_reference
from core.stories import StoryError, validate_story

FLOW = {"id": "f", "title": "t", "start": "q", "nodes": {
    "q": {"type": "question", "text": "؟", "options": [{"label": "a", "next": "r"}, {"label": "b", "next": "r"}]},
    "r": {"type": "result", "title": "t", "now": ["x"], "references": []}}}

STORY = {"id": "s", "title": "t", "start": "s1", "topics": ["x"], "parent_prompts": ["p"], "reviewed": False,
         "domain": "digital", "values": [], "scenes": {
    "s1": {"text": "t", "choices": [
        {"label": "a", "level": "best", "feedback": "f", "next": "end"},
        {"label": "b", "level": "risky", "feedback": "f", "next": "end"}]},
    "end": {"end": True, "text": "t", "lesson": "l"}}}


def test_valid_flow_and_story_pass():
    validate_flow(FLOW)
    validate_story(STORY)


def test_flow_dead_link_rejected():
    bad = copy.deepcopy(FLOW)
    bad["nodes"]["q"]["options"][0]["next"] = "nowhere"
    with pytest.raises(FlowError):
        validate_flow(bad)


def test_flow_cycle_rejected():
    bad = copy.deepcopy(FLOW)
    bad["nodes"]["x"] = {"type": "question", "text": "؟", "options": [{"label": "a", "next": "q"}, {"label": "b", "next": "q"}]}
    bad["nodes"]["q"]["options"][0]["next"] = "x"
    with pytest.raises(FlowError):
        validate_flow(bad)


def test_flow_unreachable_node_rejected():
    bad = copy.deepcopy(FLOW)
    bad["nodes"]["orphan"] = {"type": "result", "title": "t", "now": ["x"]}
    with pytest.raises(FlowError):
        validate_flow(bad)


def test_reference_rules():
    validate_reference({"name": "n", "kind": "generic"}, "w")
    with pytest.raises(FlowError):
        validate_reference({"name": "n", "kind": "official", "verified": True}, "w")
    with pytest.raises(FlowError):
        validate_reference({"name": "n", "url": "http://insecure.example"}, "w")
    validate_reference({"name": "n", "kind": "official", "verified": True,
                        "url": "https://example.gov", "verified_date": "2026-12-01"}, "w")


def test_story_reserved_id_rejected():
    bad = copy.deepcopy(STORY)
    bad["id"] = "new"
    with pytest.raises(StoryError):
        validate_story(bad)


def test_story_unknown_domain_rejected():
    bad = copy.deepcopy(STORY)
    bad["domain"] = "nope"
    with pytest.raises(StoryError):
        validate_story(bad)


def test_story_needs_best_option():
    bad = copy.deepcopy(STORY)
    bad["scenes"]["s1"]["choices"][0]["level"] = "ok"
    with pytest.raises(StoryError):
        validate_story(bad)


def test_verified_value_needs_date():
    bad = copy.deepcopy(STORY)
    bad["values"] = [{"text": "t", "kind": "hadith", "source": "s", "verified": True}]
    with pytest.raises(StoryError):
        validate_story(bad)
    bad["values"][0]["verified_date"] = "2026-12-01"
    validate_story(bad)
