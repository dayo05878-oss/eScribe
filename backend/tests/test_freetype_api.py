"""Backend regression tests for FreeType Document Editor API (Iteration 5).

Covers:
- Root health
- Documents CRUD
- Fonts: 74 total, tier grouping, licenses, search
- Templates: 16 total, 4 per tier, category groups
- Trials: server-side 10-day trial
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
        assert api.get(f"{API}/documents/{cid}").status_code == 200
        assert api.delete(f"{API}/documents/{cid}").status_code == 200
        assert api.get(f"{API}/documents/{cid}").status_code == 404


# ---------- Fonts (Iteration 5: 74 total, ladder 29/44/59/74) ----------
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
        fonts = r.json()
        by_tier = {"free": 0, "studio": 0, "plus": 0, "premium": 0}
        for f in fonts:
            t = f.get("min_tier", "free")
            assert t in by_tier, f"Unexpected tier {t} on {f['family']}"
            by_tier[t] += 1
        assert by_tier == {"free": 29, "studio": 15, "plus": 15, "premium": 15}, by_tier

    def test_ofl_filter_includes_new_families(self, api):
        r = api.get(f"{API}/fonts", params={"license": "OFL"})
        assert r.status_code == 200
        fonts = r.json()
        assert all(f["license"] == "OFL" for f in fonts)
        families = {f["family"] for f in fonts}
        assert "Source Sans 3" in families
        assert "Cardo" in families
        assert "Pacifico" in families

    def test_licenses_endpoint(self, api):
        r = api.get(f"{API}/fonts/licenses")
        assert r.status_code == 200
        codes = {lic["code"] for lic in r.json()}
        assert codes == {"OFL", "APACHE", "UBUNTU", "MIT", "PUBLIC"}


# ---------- Templates (Iteration 6: 17 total, split premium timesheet/order_form) ----------
class TestTemplates:
    def test_list_is_17(self, api):
        r = api.get(f"{API}/templates")
        assert r.status_code == 200
        tpls = r.json()
        assert len(tpls) == 17, f"Expected 17 templates, got {len(tpls)}"
        required = {"id", "name", "category", "min_tier", "icon", "description"}
        for t in tpls:
            assert required.issubset(t.keys()), t
            assert t["category"] in EXPECTED_CATEGORIES, t["category"]

    def test_grouping_free_studio_plus_premium(self, api):
        tpls = api.get(f"{API}/templates").json()
        by_tier = {"free": 0, "studio": 0, "plus": 0, "premium": 0}
        for t in tpls:
            by_tier[t["min_tier"]] = by_tier.get(t["min_tier"], 0) + 1
        # Premium now has 5 (was 4) because timesheet_order was split into
        # timesheet + order_form.
        assert by_tier == {"free": 4, "studio": 4, "plus": 4, "premium": 5}, by_tier

    def test_new_premium_split_ids(self, api):
        tpls = api.get(f"{API}/templates").json()
        ids = {t["id"]: t for t in tpls}
        # New split IDs present
        assert "timesheet" in ids, "Missing new template id 'timesheet'"
        assert "order_form" in ids, "Missing new template id 'order_form'"
        # Old combined id must be gone
        assert "timesheet_order" not in ids, "Old id 'timesheet_order' should be removed"
        # Names / tier / category sanity
        assert ids["timesheet"]["name"] == "Time Sheet"
        assert ids["timesheet"]["min_tier"] == "premium"
        assert ids["order_form"]["name"] == "Purchase Order Form"
        assert ids["order_form"]["min_tier"] == "premium"

    def test_get_agenda_full(self, api):
        r = api.get(f"{API}/templates/agenda")
        assert r.status_code == 200
        body = r.json()
        assert body["id"] == "agenda"
        assert "<h1>Meeting Agenda</h1>" in body["html"]

    def test_get_timesheet_full(self, api):
        r = api.get(f"{API}/templates/timesheet")
        assert r.status_code == 200
        body = r.json()
        assert body["id"] == "timesheet"
        assert body["name"] == "Time Sheet"
        assert "html" in body and "<h1>Weekly Time Sheet</h1>" in body["html"]

    def test_get_order_form_full(self, api):
        r = api.get(f"{API}/templates/order_form")
        assert r.status_code == 200
        body = r.json()
        assert body["id"] == "order_form"
        assert body["name"] == "Purchase Order Form"
        assert "html" in body and "<h1>Purchase Order</h1>" in body["html"]

    def test_get_missing_template_404(self, api):
        r = api.get(f"{API}/templates/does-not-exist")
        assert r.status_code == 404

    def test_old_timesheet_order_returns_404(self, api):
        # Old combined id should no longer be reachable
        r = api.get(f"{API}/templates/timesheet_order")
        assert r.status_code == 404


# ---------- Trials (server-side 10-day trial) ----------
class TestTrials:
    device = f"itest1_{uuid.uuid4().hex[:8]}"

    def test_start_trial_studio(self, api):
        r = api.post(f"{API}/trials", json={"device_id": self.device, "tier": "studio"})
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["tier"] == "studio"
        assert body["already_used"] is False
        started = dtparser.isoparse(body["started_at"])
        ends = dtparser.isoparse(body["ends_at"])
        delta = ends - started
        assert timedelta(days=10) - timedelta(seconds=5) <= delta <= timedelta(days=10) + timedelta(seconds=5)

    def test_start_trial_idempotent(self, api):
        # Second call must return already_used=True with SAME started_at
        r1 = api.post(f"{API}/trials", json={"device_id": self.device, "tier": "studio"})
        assert r1.status_code == 200
        b1 = r1.json()
        r2 = api.post(f"{API}/trials", json={"device_id": self.device, "tier": "premium"})
        assert r2.status_code == 200
        b2 = r2.json()
        assert b2["already_used"] is True
        # Tier stays as originally recorded (studio)
        assert b2["tier"] == "studio"
        assert b1["started_at"] == b2["started_at"]

    def test_start_trial_free_400(self, api):
        r = api.post(f"{API}/trials", json={"device_id": "dev_free_reject", "tier": "free"})
        assert r.status_code == 400

    def test_get_mine_returns_trial(self, api):
        r = api.get(f"{API}/trials/mine", params={"device_id": self.device})
        assert r.status_code == 200
        body = r.json()
        assert body is not None
        assert body["tier"] == "studio"
        assert body["already_used"] is True

    def test_get_mine_neverused_returns_null(self, api):
        never = f"neverused_{uuid.uuid4().hex[:8]}"
        r = api.get(f"{API}/trials/mine", params={"device_id": never})
        assert r.status_code == 200
        assert r.json() is None
