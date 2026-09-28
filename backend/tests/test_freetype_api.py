"""Backend regression tests for FreeType Document Editor API (Iteration 7).

Covers:
- Root health
- Documents CRUD
- Documents duplicate (Save As)
- Fonts: 74 total, tier grouping, licenses
- Templates: 18 total, 5 free + 4/4/5, freestyle new
- Trials: server-side 7-day trial
"""
import os
import uuid
from datetime import timedelta
from dateutil import parser as dtparser

import pytest
import requests

BASE_URL = os.environ.get(
    "EXPO_PUBLIC_BACKEND_URL",
    "https://font-license-tool.preview.emergentagent.com",
).rstrip("/")
API = f"{BASE_URL}/api"

EXPECTED_CATEGORIES = {
    "Agility & Plans",
    "Business & Office",
    "Career & HR",
    "Data & Forms",
    "Covers",
}


@pytest.fixture(scope="session")
def api():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# ---------- Health ----------
class TestHealth:
    def test_root_status_ok(self, api):
        r = api.get(f"{API}/")
        assert r.status_code == 200
        assert r.json().get("status") == "ok"


# ---------- Documents CRUD (anonymous) ----------
class TestDocumentsCRUD:
    created_id = None

    def test_create_document(self, api):
        payload = {
            "title": "TEST_freetype_doc",
            "content_html": "<p>hello world</p>",
            "content_text": "hello world foo bar baz",
            "font_family": "Inter",
            "font_size": 18,
        }
        r = api.post(f"{API}/documents", json=payload)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data.get("id") and "_id" not in data
        assert data["title"] == "TEST_freetype_doc"
        TestDocumentsCRUD.created_id = data["id"]

    def test_get_and_delete(self, api):
        cid = TestDocumentsCRUD.created_id
        assert cid
        r = api.get(f"{API}/documents/{cid}")
        assert r.status_code == 200
        # Verify list also returns it
        lr = api.get(f"{API}/documents")
        assert lr.status_code == 200
        assert any(d["id"] == cid for d in lr.json())
        # Update
        upd = api.put(f"{API}/documents/{cid}", json={"title": "TEST_freetype_doc_v2"})
        assert upd.status_code == 200
        assert upd.json()["title"] == "TEST_freetype_doc_v2"
        # Delete + verify 404
        assert api.delete(f"{API}/documents/{cid}").status_code == 200
        assert api.get(f"{API}/documents/{cid}").status_code == 404


# ---------- Documents Duplicate (Save As) — NEW in iter 7 ----------
class TestDocumentsDuplicate:
    src_id = None

    def _create_source(self, api):
        payload = {
            "title": "TEST_freetype_src",
            "content_html": "<p>source html body</p>",
            "content_text": "source text body one two three",
            "font_family": "Inter",
            "font_size": 20,
        }
        r = api.post(f"{API}/documents", json=payload)
        assert r.status_code == 200, r.text
        return r.json()

    def test_duplicate_with_explicit_title(self, api):
        src = self._create_source(api)
        TestDocumentsDuplicate.src_id = src["id"]
        r = api.post(
            f"{API}/documents/{src['id']}/duplicate",
            json={"title": "My copy"},
        )
        assert r.status_code == 200, r.text
        copy = r.json()
        assert copy["id"] != src["id"], "duplicate must return a NEW document id"
        assert copy["title"] == "My copy"
        assert copy["content_html"] == src["content_html"]
        assert copy["content_text"] == src["content_text"]
        # Original still exists
        orig = api.get(f"{API}/documents/{src['id']}")
        assert orig.status_code == 200
        assert orig.json()["title"] == "TEST_freetype_src"
        # Cleanup copy
        api.delete(f"{API}/documents/{copy['id']}")

    def test_duplicate_no_body_defaults_copy_of(self, api):
        src = self._create_source(api)
        r = api.post(f"{API}/documents/{src['id']}/duplicate")
        assert r.status_code == 200, r.text
        copy = r.json()
        assert copy["title"] == f"Copy of {src['title']}"
        assert copy["content_html"] == src["content_html"]
        # Cleanup
        api.delete(f"{API}/documents/{src['id']}")
        api.delete(f"{API}/documents/{copy['id']}")

    def test_duplicate_missing_id_returns_404(self, api):
        r = api.post(
            f"{API}/documents/does-not-exist-xyz/duplicate",
            json={"title": "no"},
        )
        assert r.status_code == 404

    def test_duplicate_cleanup_src(self, api):
        # Best-effort cleanup of the src from first test if left behind
        if TestDocumentsDuplicate.src_id:
            api.delete(f"{API}/documents/{TestDocumentsDuplicate.src_id}")


# ---------- Fonts (regression: 74 total, ladder 29/15/15/15) ----------
class TestFonts:
    def test_list_all_fonts_is_74(self, api):
        r = api.get(f"{API}/fonts")
        assert r.status_code == 200
        fonts = r.json()
        assert isinstance(fonts, list)
        assert len(fonts) == 74, f"Expected 74 fonts, got {len(fonts)}"
        for key in ("family", "license", "license_name", "category", "ttf", "min_tier"):
            assert key in fonts[0]

    def test_tier_grouping_29_15_15_15(self, api):
        r = api.get(f"{API}/fonts")
        by_tier = {"blueprint": 0, "author": 0, "studio": 0, "carpet": 0}
        for f in r.json():
            by_tier[f.get("min_tier", "blueprint")] = by_tier.get(f.get("min_tier", "blueprint"), 0) + 1
        assert by_tier == {"blueprint": 29, "author": 15, "studio": 15, "carpet": 15}, by_tier

    def test_licenses_endpoint(self, api):
        r = api.get(f"{API}/fonts/licenses")
        assert r.status_code == 200
        codes = {lic["code"] for lic in r.json()}
        assert codes == {"OFL", "APACHE", "UBUNTU", "MIT", "PUBLIC"}


# ---------- Templates (Iteration 7: 18 total, 5 free incl. freestyle) ----------
class TestTemplates:
    def test_list_is_18(self, api):
        r = api.get(f"{API}/templates")
        assert r.status_code == 200
        tpls = r.json()
        assert len(tpls) == 26, f"Expected 26 templates (18 base + 8 covers), got {len(tpls)}"
        required = {"id", "name", "category", "min_tier", "icon", "description"}
        for t in tpls:
            assert required.issubset(t.keys()), t
            assert t["category"] in EXPECTED_CATEGORIES, t["category"]

    def test_grouping_13_basic_4_studio_4_plus_5_premium(self, api):
        tpls = api.get(f"{API}/templates").json()
        by_tier = {}
        for t in tpls:
            by_tier[t["min_tier"]] = by_tier.get(t["min_tier"], 0) + 1
        # Basic = 5 built-in templates + 8 cover-page templates = 13.
        assert by_tier == {"blueprint": 13, "author": 4, "studio": 4, "carpet": 5}, by_tier

    def test_freestyle_template_exists(self, api):
        tpls = api.get(f"{API}/templates").json()
        ids = {t["id"]: t for t in tpls}
        assert "freestyle" in ids, "New template id 'freestyle' missing"
        fs = ids["freestyle"]
        assert fs["name"] == "Freestyle Document"
        assert fs["min_tier"] == "blueprint"
        assert fs["category"] == "Agility & Plans"

    def test_get_freestyle_full(self, api):
        r = api.get(f"{API}/templates/freestyle")
        assert r.status_code == 200
        body = r.json()
        assert body["id"] == "freestyle"
        assert body["name"] == "Freestyle Document"
        assert body["min_tier"] == "blueprint"
        assert body["category"] == "Agility & Plans"
        # Iter 11: Freestyle is now truly blank — html is an empty string.
        assert "html" in body and body["html"] == ""

    def test_get_agenda_full_regression(self, api):
        r = api.get(f"{API}/templates/agenda")
        assert r.status_code == 200
        assert "<h1>Meeting Agenda</h1>" in r.json()["html"]

    def test_get_missing_template_404(self, api):
        r = api.get(f"{API}/templates/does-not-exist")
        assert r.status_code == 404


# ---------- Trials (server-side 7-day trial) ----------
class TestTrials:
    device = f"itest1_{uuid.uuid4().hex[:8]}"

    def test_start_trial_studio(self, api):
        r = api.post(f"{API}/trials", json={"device_id": self.device, "tier": "author"})
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["tier"] == "author"
        assert body["already_used"] is False
        started = dtparser.isoparse(body["started_at"])
        ends = dtparser.isoparse(body["ends_at"])
        delta = ends - started
        assert timedelta(days=7) - timedelta(seconds=5) <= delta <= timedelta(days=7) + timedelta(seconds=5)

    def test_start_trial_idempotent(self, api):
        r1 = api.post(f"{API}/trials", json={"device_id": self.device, "tier": "author"})
        b1 = r1.json()
        r2 = api.post(f"{API}/trials", json={"device_id": self.device, "tier": "carpet"})
        b2 = r2.json()
        assert b2["already_used"] is True
        assert b2["tier"] == "author"
        assert b1["started_at"] == b2["started_at"]

    def test_start_trial_invalid_tier_400(self, api):
        # After the June 2026 rebrand, Basic is a real paid tier that can
        # be trialed. Only unknown / mistyped tiers should be rejected.
        r = api.post(f"{API}/trials", json={"device_id": "dev_reject", "tier": "nonsense"})
        assert r.status_code == 400

    def test_get_mine_returns_trial(self, api):
        r = api.get(f"{API}/trials/mine", params={"device_id": self.device})
        assert r.status_code == 200
        body = r.json()
        assert body is not None
        assert body["tier"] == "author"
        assert body["already_used"] is True

    def test_get_mine_neverused_returns_null(self, api):
        never = f"neverused_{uuid.uuid4().hex[:8]}"
        r = api.get(f"{API}/trials/mine", params={"device_id": never})
        assert r.status_code == 200
        assert r.json() is None
