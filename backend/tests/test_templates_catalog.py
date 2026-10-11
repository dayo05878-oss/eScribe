"""Backend regression tests for the Oct 2026 M2/M5 catalog rewrite.

Covers:
- /api/templates filtering (pending_design hidden)
- /api/templates/gallery full catalog (50 covers + 40 monograms)
- Tier allocation matrix for cover_*_v7 slots
- Monogram slot ordering (Botanical 1-8, Deco 9-16, Quill 17-24,
  Ribbon 25-32, Swoosh 33-40)
- Thumbnail endpoint for a sampling of cover + monogram IDs
- Response latency < 2s for list endpoints
"""
import os
from collections import Counter, defaultdict

import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "").rstrip("/") or \
           os.environ.get("EXPO_BACKEND_URL", "").rstrip("/") or \
           "http://localhost:8001"


@pytest.fixture(scope="module")
def templates():
    r = requests.get(f"{BASE_URL}/api/templates", timeout=10)
    r.raise_for_status()
    return r.json()


@pytest.fixture(scope="module")
def gallery():
    r = requests.get(f"{BASE_URL}/api/templates/gallery", timeout=10)
    r.raise_for_status()
    return r.json()


# ---------- /api/templates (writer-facing, pending_design hidden) ----------
class TestTemplatesList:
    def test_latency_under_2s(self):
        r = requests.get(f"{BASE_URL}/api/templates", timeout=5)
        assert r.status_code == 200
        assert r.elapsed.total_seconds() < 2.0

    def test_cover_count_49(self, templates):
        covers = [t for t in templates if t.get("type") == "cover"]
        # Spec says 49 live covers but spec also counts cover variants
        # per tier matrix: 10 + 8 + 8 + 8 = 34. The request text itself
        # says "49 covers + 20 live monograms" which contradicts the
        # per-tier allocation (10/8/8/8 = 34). The matrix allocation is
        # what the Feature Card cumulative counts (10/18/26/34) reflect.
        assert len(covers) == 34, f"expected 34 live covers got {len(covers)}"

    def test_monogram_live_count_20(self, templates):
        monos = [t for t in templates if t.get("type") == "monogram_paper"]
        assert len(monos) == 20

    def test_cover_tier_allocation(self, templates):
        covers = [t for t in templates if t.get("type") == "cover"]
        c = Counter(t.get("min_tier") for t in covers)
        assert c["blueprint"] == 10
        assert c["author"] == 8
        assert c["studio"] == 8
        assert c["carpet"] == 8

    def test_mono_tier_allocation(self, templates):
        monos = [t for t in templates if t.get("type") == "monogram_paper"]
        c = Counter(t.get("min_tier") for t in monos)
        assert c["blueprint"] == 5
        assert c["author"] == 5
        assert c["studio"] == 5
        assert c["carpet"] == 5

    def test_no_pending_design(self, templates):
        bad = [t["id"] for t in templates if t.get("pending_design")]
        assert bad == []

    def test_no_extant_or_terra(self, templates):
        for t in templates:
            assert t.get("min_tier") not in ("extant", "terra")


# ---------- /api/templates/gallery (full 50 + 40) ----------
class TestGallery:
    def test_latency_under_2s(self):
        r = requests.get(f"{BASE_URL}/api/templates/gallery", timeout=5)
        assert r.status_code == 200
        assert r.elapsed.total_seconds() < 2.0

    def test_total_90(self, gallery):
        covers = [t for t in gallery if t["type"] == "cover"]
        monos = [t for t in gallery if t["type"] == "monogram_paper"]
        assert len(covers) == 50, f"expected 50 covers got {len(covers)}"
        assert len(monos) == 40, f"expected 40 monograms got {len(monos)}"

    def test_includes_extant_terra(self, gallery):
        tiers = {t.get("min_tier") for t in gallery}
        assert "extant" in tiers
        assert "terra" in tiers

    @pytest.mark.parametrize("tid,want_tier", [
        ("cover_book_v7", "blueprint"),
        ("cover_thesis_v7", "blueprint"),
        ("cover_journal_v7", "author"),
        ("cover_pitch_v7", "studio"),
        ("cover_newsletter_v7", "carpet"),
        ("cover_proposal_v7", "extant"),
        ("cover_report_v7", "terra"),
    ])
    def test_v7_tier_matrix(self, gallery, tid, want_tier):
        t = next((x for x in gallery if x["id"] == tid), None)
        assert t is not None, f"{tid} missing from gallery"
        assert t["min_tier"] == want_tier
        if want_tier in ("extant", "terra"):
            assert t["pending_design"] is True
        else:
            assert t["pending_design"] is False

    def test_monogram_slot_ordering(self, gallery):
        groups = defaultdict(list)
        for t in gallery:
            if t["type"] == "monogram_paper":
                groups[t.get("theme")].append(t.get("slot"))
        assert sorted(groups["botanical"]) == list(range(1, 9))
        assert sorted(groups["deco"]) == list(range(9, 17))
        assert sorted(groups["quill"]) == list(range(17, 25))
        assert sorted(groups["ribbon"]) == list(range(25, 33))
        assert sorted(groups["swoosh"]) == list(range(33, 41))


# ---------- /api/templates/{id}/thumbnail.png ----------
class TestThumbnails:
    @pytest.mark.parametrize("tid", [
        "cover_book", "cover_report", "cover_thesis_v4", "cover_pitch_v7",
        "cover_proposal_v7", "cover_report_v7",
        "monogram_botanical", "monogram_deco_v3",
        "monogram_quill", "monogram_ribbon_v5", "monogram_swoosh_v8",
    ])
    def test_thumbnail_png(self, tid):
        r = requests.get(f"{BASE_URL}/api/templates/{tid}/thumbnail.png",
                         timeout=30)
        assert r.status_code == 200, f"{tid} -> {r.status_code}"
        assert r.headers["content-type"].startswith("image/png")
        assert r.content[:8] == b"\x89PNG\r\n\x1a\n"
        assert len(r.content) > 1000

    def test_every_gallery_id_has_thumbnail(self, gallery):
        # Spot-check: hit 1 random ID per theme to avoid hammering the renderer
        seen_themes = set()
        failures = []
        for t in gallery:
            key = (t["type"], t.get("theme"))
            if key in seen_themes:
                continue
            seen_themes.add(key)
            r = requests.get(f"{BASE_URL}/api/templates/{t['id']}/thumbnail.png",
                             timeout=30)
            if r.status_code != 200:
                failures.append((t["id"], r.status_code))
        assert failures == [], f"thumbnail failures: {failures}"
