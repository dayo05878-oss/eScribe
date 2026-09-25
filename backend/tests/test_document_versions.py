"""Backend tests for the new Document Versions endpoints (Phase 2, Jun-2026).

Covers:
- GET /documents/{id}/versions initial empty
- PUT /documents/{id} snapshots the PREVIOUS state when content changes
- 60-second throttle: two rapid PUTs -> only one snapshot
- Restore endpoint creates a new snapshot of the pre-restore state
- Ownership guard: /versions 404 on unknown doc
"""
import os
import time
import uuid

import pytest
import requests

BASE_URL = os.environ.get(
    "EXPO_PUBLIC_BACKEND_URL",
    "https://font-license-tool.preview.emergentagent.com",
).rstrip("/")
API = f"{BASE_URL}/api"


@pytest.fixture(scope="module")
def api():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def doc(api):
    payload = {
        "title": "TEST_versions_doc",
        "content_html": "<p>v1 body</p>",
        "content_text": "v1 body",
        "font_family": "Inter",
        "font_size": 18,
    }
    r = api.post(f"{API}/documents", json=payload)
    assert r.status_code == 200, r.text
    d = r.json()
    yield d
    # cleanup
    try:
        api.delete(f"{API}/documents/{d['id']}")
    except Exception:
        pass


class TestVersionEndpoints:
    def test_initial_versions_empty(self, api, doc):
        r = api.get(f"{API}/documents/{doc['id']}/versions")
        assert r.status_code == 200, r.text
        assert r.json() == []

    def test_put_creates_snapshot_of_previous(self, api, doc):
        # Update content -> snapshot of PREVIOUS state (v1) appears
        r = api.put(
            f"{API}/documents/{doc['id']}",
            json={"content_html": "<p>v2 body</p>", "content_text": "v2 body"},
        )
        assert r.status_code == 200, r.text
        assert r.json()["content_html"] == "<p>v2 body</p>"

        vr = api.get(f"{API}/documents/{doc['id']}/versions")
        assert vr.status_code == 200
        versions = vr.json()
        assert len(versions) == 1, f"expected 1 snapshot, got {len(versions)}: {versions}"
        v = versions[0]
        # Snapshot must be the PREVIOUS state (v1), not the new one
        assert "id" in v and "created_at" in v
        assert v["document_id"] == doc["id"]
        assert v["title"] == "TEST_versions_doc"
        # Word count of the previous body 'v1 body' -> 2
        assert v["word_count"] == 2
        # content_html not in the summary payload
        assert "content_html" not in v

    def test_throttle_within_60s(self, api, doc):
        # A second rapid update should NOT create a new snapshot
        r = api.put(
            f"{API}/documents/{doc['id']}",
            json={"content_html": "<p>v3 body</p>", "content_text": "v3 body"},
        )
        assert r.status_code == 200
        vr = api.get(f"{API}/documents/{doc['id']}/versions")
        versions = vr.json()
        # Still exactly the single v1 snapshot from the previous test
        assert len(versions) == 1, f"throttle failed: got {len(versions)} versions"

    def test_no_snapshot_when_content_unchanged(self, api, doc):
        # PUT with identical content_html — no new snapshot (regardless of throttle)
        r = api.put(
            f"{API}/documents/{doc['id']}",
            json={"content_html": "<p>v3 body</p>", "content_text": "v3 body"},
        )
        assert r.status_code == 200
        vr = api.get(f"{API}/documents/{doc['id']}/versions")
        assert len(vr.json()) == 1

    def test_get_full_version(self, api, doc):
        versions = api.get(f"{API}/documents/{doc['id']}/versions").json()
        version_id = versions[0]["id"]
        r = api.get(f"{API}/documents/{doc['id']}/versions/{version_id}")
        assert r.status_code == 200, r.text
        full = r.json()
        # Full payload includes the html / text
        assert full["content_html"] == "<p>v1 body</p>"
        assert full["content_text"] == "v1 body"
        assert full["id"] == version_id

    def test_restore_creates_snapshot_of_current(self, api, doc):
        """POST /versions/{id}/restore: current (v3) state should be snapshotted first,
        then the doc rolled back to v1."""
        versions_before = api.get(f"{API}/documents/{doc['id']}/versions").json()
        assert len(versions_before) == 1
        v1_snap_id = versions_before[0]["id"]

        # Restore v1
        r = api.post(f"{API}/documents/{doc['id']}/versions/{v1_snap_id}/restore")
        assert r.status_code == 200, r.text
        restored = r.json()
        assert restored["content_html"] == "<p>v1 body</p>"

        # A NEW snapshot of the pre-restore (v3) state should now be visible
        versions_after = api.get(f"{API}/documents/{doc['id']}/versions").json()
        assert len(versions_after) == 2, versions_after
        # The newest snapshot must be the v3 body (pre-restore state)
        newest = versions_after[0]
        # sanity: full fetch of newest shows v3
        full = api.get(
            f"{API}/documents/{doc['id']}/versions/{newest['id']}"
        ).json()
        assert full["content_html"] == "<p>v3 body</p>", full

        # And the doc itself is now v1 again
        cur = api.get(f"{API}/documents/{doc['id']}").json()
        assert cur["content_html"] == "<p>v1 body</p>"

    def test_versions_404_on_unknown_doc(self, api):
        r = api.get(f"{API}/documents/{uuid.uuid4()}/versions")
        assert r.status_code == 404

    def test_restore_404_on_unknown_version(self, api, doc):
        r = api.post(
            f"{API}/documents/{doc['id']}/versions/{uuid.uuid4()}/restore"
        )
        assert r.status_code == 404
