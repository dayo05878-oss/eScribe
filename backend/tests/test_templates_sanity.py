"""Backend sanity check for /api/templates — covers + monograms + tier distribution."""
import os
from collections import Counter

import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://mee-preview.preview.emergentagent.com").rstrip("/")


@pytest.fixture(scope="module")
def templates():
    r = requests.get(f"{BASE_URL}/api/templates", timeout=30)
    assert r.status_code == 200, f"GET /api/templates returned {r.status_code}"
    return r.json()


# ---- /api/templates: live cover + monogram counts ----
def test_templates_live_cover_count(templates):
    live_covers = [t for t in templates if t.get("type") == "cover" and not t.get("pending_design")]
    assert len(live_covers) == 34, f"expected 34 live covers, got {len(live_covers)}"


def test_templates_live_monogram_count(templates):
    live_monos = [t for t in templates if t.get("type") == "monogram_paper" and not t.get("pending_design")]
    assert len(live_monos) == 20, f"expected 20 live monograms, got {len(live_monos)}"


# ---- /api/templates: tier distribution ----
def test_templates_cover_tier_distribution(templates):
    live_covers = [t for t in templates if t.get("type") == "cover" and not t.get("pending_design")]
    tier_counts = Counter(t.get("min_tier") for t in live_covers)
    # blueprint=10, author=8, studio=8, carpet=8
    assert tier_counts["blueprint"] == 10
    assert tier_counts["author"] == 8
    assert tier_counts["studio"] == 8
    assert tier_counts["carpet"] == 8


def test_templates_monogram_tier_distribution(templates):
    live_monos = [t for t in templates if t.get("type") == "monogram_paper" and not t.get("pending_design")]
    tier_counts = Counter(t.get("min_tier") for t in live_monos)
    # 5/5/5/5
    assert tier_counts["blueprint"] == 5
    assert tier_counts["author"] == 5
    assert tier_counts["studio"] == 5
    assert tier_counts["carpet"] == 5
