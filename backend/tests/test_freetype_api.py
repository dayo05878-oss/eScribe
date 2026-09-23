"""Backend regression tests for FreeType Document Editor API.

Covers:
- Root health
- Documents CRUD (create, list, get, update, soft-delete)
- Fonts: list, filters (OFL, UBUNTU), licenses, search
"""
import os
import pytest
import requests

BASE_URL = os.environ.get(
    "EXPO_PUBLIC_BACKEND_URL",
    "https://font-license-tool.preview.emergentagent.com",
).rstrip("/")
API = f"{BASE_URL}/api"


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
        body = r.json()
        assert body.get("status") == "ok"


# ---------- Documents CRUD ----------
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
        assert "id" in data and data["id"]
        assert "_id" not in data
        assert data["title"] == "TEST_freetype_doc"
        assert data["font_family"] == "Inter"
        TestDocumentsCRUD.created_id = data["id"]

    def test_list_documents_contains_created(self, api):
        assert TestDocumentsCRUD.created_id
        r = api.get(f"{API}/documents")
        assert r.status_code == 200
        items = r.json()
        assert isinstance(items, list)
        match = [d for d in items if d["id"] == TestDocumentsCRUD.created_id]
        assert match, "Newly created document not found in list"
        doc = match[0]
        assert "word_count" in doc
        assert "content_preview" in doc
        assert doc["word_count"] == 5  # "hello world foo bar baz" = 5 words
        assert doc["content_preview"].startswith("hello world")
        assert "_id" not in doc

    def test_get_document_by_id(self, api):
        r = api.get(f"{API}/documents/{TestDocumentsCRUD.created_id}")
        assert r.status_code == 200
        d = r.json()
        assert d["id"] == TestDocumentsCRUD.created_id
        assert d["content_html"] == "<p>hello world</p>"
        assert "_id" not in d

    def test_update_document_title_bumps_updated_at(self, api):
        # Fetch existing updated_at
        pre = api.get(f"{API}/documents/{TestDocumentsCRUD.created_id}").json()
        pre_updated = pre["updated_at"]

        r = api.put(
            f"{API}/documents/{TestDocumentsCRUD.created_id}",
            json={"title": "TEST_freetype_updated"},
        )
        assert r.status_code == 200
        d = r.json()
        assert d["title"] == "TEST_freetype_updated"
        assert d["updated_at"] != pre_updated

        # Verify persistence
        r2 = api.get(f"{API}/documents/{TestDocumentsCRUD.created_id}")
        assert r2.json()["title"] == "TEST_freetype_updated"

    def test_delete_document_soft(self, api):
        r = api.delete(f"{API}/documents/{TestDocumentsCRUD.created_id}")
        assert r.status_code == 200
        assert r.json().get("success") is True

        # No longer in list
        items = api.get(f"{API}/documents").json()
        assert not any(d["id"] == TestDocumentsCRUD.created_id for d in items)

        # GET returns 404
        g = api.get(f"{API}/documents/{TestDocumentsCRUD.created_id}")
        assert g.status_code == 404

    def test_get_missing_document_404(self, api):
        r = api.get(f"{API}/documents/nonexistent-id-xyz")
        assert r.status_code == 404


# ---------- Fonts ----------
class TestFonts:
    def test_list_all_fonts(self, api):
        r = api.get(f"{API}/fonts")
        assert r.status_code == 200
        fonts = r.json()
        assert isinstance(fonts, list)
        assert len(fonts) == 29, f"Expected 29 curated fonts, got {len(fonts)}"
        f0 = fonts[0]
        for key in ("family", "license", "license_name", "category", "ttf"):
            assert key in f0

    def test_filter_ubuntu(self, api):
        r = api.get(f"{API}/fonts", params={"license": "UBUNTU"})
        assert r.status_code == 200
        fonts = r.json()
        assert len(fonts) >= 1
        assert all(f["license"] == "UBUNTU" for f in fonts)
        assert any(f["family"] == "Ubuntu" for f in fonts)

    def test_filter_ofl(self, api):
        r = api.get(f"{API}/fonts", params={"license": "OFL"})
        assert r.status_code == 200
        fonts = r.json()
        assert all(f["license"] == "OFL" for f in fonts)
        assert len(fonts) >= 25  # Vast majority are OFL

    def test_filter_apache(self, api):
        r = api.get(f"{API}/fonts", params={"license": "APACHE"})
        assert r.status_code == 200
        fonts = r.json()
        assert any(f["family"] == "Roboto" for f in fonts)
        assert all(f["license"] == "APACHE" for f in fonts)

    def test_licenses_endpoint(self, api):
        r = api.get(f"{API}/fonts/licenses")
        assert r.status_code == 200
        licenses = r.json()
        assert len(licenses) == 5
        codes = {lic["code"] for lic in licenses}
        assert codes == {"OFL", "APACHE", "UBUNTU", "MIT", "PUBLIC"}
        for lic in licenses:
            assert lic["name"] and lic["description"] and lic["url"]

    def test_search_serif(self, api):
        r = api.get(f"{API}/fonts/search", params={"q": "serif"})
        assert r.status_code == 200
        fonts = r.json()
        assert len(fonts) > 0
        # Should match category=serif or sans-serif or descriptions mentioning serif
        for f in fonts:
            hay = f"{f['family']} {f['category']} {f['description']}".lower()
            assert "serif" in hay

    def test_search_inter(self, api):
        r = api.get(f"{API}/fonts/search", params={"q": "inter"})
        assert r.status_code == 200
        fonts = r.json()
        assert any(f["family"] == "Inter" for f in fonts)

    def test_search_empty_returns_all(self, api):
        r = api.get(f"{API}/fonts/search", params={"q": ""})
        assert r.status_code == 200
        assert len(r.json()) == 29
