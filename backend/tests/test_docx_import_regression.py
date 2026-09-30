"""Backend regression tests for the docx-import feature iteration.

Covers:
- Core: GET /api/, GET/POST/PUT/DELETE /api/documents, GET /api/templates, GET /api/fonts
- Auth: GET /api/auth/me (401), POST /api/auth/session (401), POST /api/auth/logout (200)
"""

import os
import uuid

import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    raise RuntimeError("EXPO_PUBLIC_BACKEND_URL not set")

API = f"{BASE_URL}/api"


@pytest.fixture(scope="module")
def s():
    sess = requests.Session()
    sess.headers.update({"Content-Type": "application/json"})
    return sess


# -------- Core --------

def test_root_status(s):
    r = s.get(f"{API}/")
    assert r.status_code == 200, r.text
    body = r.json()
    assert body.get("status") == "ok"


def test_list_templates(s):
    r = s.get(f"{API}/templates")
    assert r.status_code == 200, r.text
    data = r.json()
    assert isinstance(data, list)
    assert len(data) > 0
    assert "id" in data[0] and "min_tier" in data[0]


def test_list_fonts(s):
    r = s.get(f"{API}/fonts")
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


def test_list_documents(s):
    r = s.get(f"{API}/documents")
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


def test_document_crud_flow(s):
    # CREATE
    payload = {
        "title": f"TEST_docx_regression_{uuid.uuid4().hex[:6]}",
        "content_html": "<p>hello</p>",
        "content_text": "hello",
    }
    r = s.post(f"{API}/documents", json=payload)
    assert r.status_code in (200, 201), r.text
    doc = r.json()
    doc_id = doc["id"]
    assert doc["title"] == payload["title"]

    # GET via list
    r = s.get(f"{API}/documents")
    assert r.status_code == 200
    assert any(d["id"] == doc_id for d in r.json())

    # UPDATE
    r = s.put(
        f"{API}/documents/{doc_id}",
        json={"title": payload["title"] + "_upd", "content_html": "<p>updated</p>", "content_text": "updated"},
    )
    assert r.status_code == 200, r.text
    updated = r.json()
    assert updated["title"].endswith("_upd")

    # DELETE
    r = s.delete(f"{API}/documents/{doc_id}")
    assert r.status_code in (200, 204), r.text

    # verify gone
    r = s.get(f"{API}/documents")
    assert not any(d["id"] == doc_id for d in r.json())


# -------- Auth --------

def test_auth_me_without_token(s):
    r = requests.get(f"{API}/auth/me")
    assert r.status_code == 401
    assert "not authenticated" in r.text.lower() or "detail" in r.json()


def test_auth_session_bogus(s):
    r = requests.post(f"{API}/auth/session", json={"session_id": "bogus"})
    assert r.status_code == 401, r.text


def test_auth_logout_no_auth(s):
    r = requests.post(f"{API}/auth/logout")
    assert r.status_code == 200, r.text
    body = r.json()
    assert body.get("success") is True
