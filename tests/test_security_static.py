import re

from tools.build import ROOT

SITE = ROOT / "site"
HTML = (SITE / "index.html").read_text(encoding="utf-8")
JS_RAW = (SITE / "app.js").read_text(encoding="utf-8")
# comments may mention banned APIs; only real code is checked
JS = re.sub(r"(?m)^\s*//.*$", "", re.sub(r"/\*.*?\*/", "", JS_RAW, flags=re.S))
CSS = (SITE / "styles.css").read_text(encoding="utf-8")
HEADERS = (SITE / "_headers").read_text(encoding="utf-8")


def csp(text):
    return re.search(r"Content-Security-Policy[^\n]*?(default-src[^\"\n]*)", text).group(1)


def test_csp_is_strict():
    policy = csp(HTML)
    assert "'unsafe-inline'" not in policy and "'unsafe-eval'" not in policy
    assert "script-src 'self'" in policy and "default-src 'self'" in policy
    assert "base-uri 'none'" in policy and "form-action 'none'" in policy


def test_headers_file_matches_html_csp():
    assert "frame-ancestors 'none'" in HEADERS
    assert csp(HTML).split("; ") == [p for p in csp(HEADERS).split("; ") if not p.startswith("frame-ancestors")]
    assert "nosniff" in HEADERS and "no-referrer" in HEADERS


def test_no_inline_scripts_or_handlers():
    for tag in re.findall(r"<script[^>]*>", HTML):
        assert "src=" in tag, "سكربت مضمّن"
    assert not re.search(r"\son[a-z]+\s*=", HTML)
    assert "javascript:" not in HTML


def test_js_avoids_dangerous_apis():
    for banned in ("innerHTML", "outerHTML", "insertAdjacentHTML", "document.write", "eval(", "new Function", "XMLHttpRequest"):
        assert banned not in JS, banned
    assert "http://" not in JS


def test_no_external_requests_in_css_or_js():
    assert not re.search(r"url\(\s*['\"]?https?:", CSS)
    assert "@import" not in CSS
    for call in re.findall(r"fetch\(([^)]*)\)", JS):
        assert "http" not in call


def test_only_local_storage_key_is_the_profiles_one():
    keys = set(re.findall(r"localStorage\.(?:get|set|remove)Item\(([A-Z_a-z']+)", JS))
    assert keys <= {"STORE_KEY"}
    assert "sessionStorage" not in JS and "document.cookie" not in JS and "indexedDB" not in JS
