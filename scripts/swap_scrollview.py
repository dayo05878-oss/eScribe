"""
Codemod: swap every `ScrollView` import from "react-native" to our
thick-bar AppScrollView wrapper. Idempotent — safe to run twice.

Transform:
  before:  import { Foo, ScrollView, Bar } from "react-native";
  after:   import { Foo, Bar } from "react-native";
           import { AppScrollView as ScrollView } from "@/src/components/app-scroll-view";

We only touch files that actually import ScrollView from "react-native".
Our wrapper file is excluded, as are the +html.tsx (no runtime JS) and
_layout.tsx (uses ScrollView.defaultProps for the Android-persistent
scrollbar hook and must keep the real class reference).
"""
import re
from pathlib import Path

ROOT = Path("/app/frontend")
SKIP = {
    ROOT / "src/components/app-scroll-view.tsx",
    ROOT / "src/components/app-flat-list.tsx",
    ROOT / "src/components/scrollbar-overlay.tsx",
    ROOT / "app/_layout.tsx",
    ROOT / "app/+html.tsx",
}

TARGET_IMPORT_PATH = '"@/src/components/app-scroll-view"'
IMPORT_LINE = (
    'import { AppScrollView as ScrollView } from '
    + TARGET_IMPORT_PATH
    + ";"
)
FLAT_IMPORT_PATH = '"@/src/components/app-flat-list"'
FLAT_IMPORT_LINE = (
    'import { AppFlatList as FlatList } from '
    + FLAT_IMPORT_PATH
    + ";"
)


def transform(src: str) -> str | None:
    if "ScrollView" not in src and "FlatList" not in src:
        return None
    needs_scrollview = (
        "ScrollView" in src and TARGET_IMPORT_PATH not in src
    )
    needs_flatlist = "FlatList" in src and FLAT_IMPORT_PATH not in src
    if not needs_scrollview and not needs_flatlist:
        return None

    # Match any `import { ... } from "react-native"` (with possible
    # whitespace / newlines in the braces).
    pattern = re.compile(
        r'import\s*\{([^}]*)\}\s*from\s*"react-native"\s*;?',
        re.MULTILINE | re.DOTALL,
    )

    pulled_scrollview = False
    pulled_flatlist = False

    def repl(m: re.Match) -> str:
        nonlocal pulled_scrollview, pulled_flatlist
        inner = m.group(1)
        parts = [p.strip() for p in inner.split(",")]
        kept = []
        for p in parts:
            if not p:
                continue
            if p == "ScrollView" and needs_scrollview:
                pulled_scrollview = True
                continue
            if p == "FlatList" and needs_flatlist:
                pulled_flatlist = True
                continue
            kept.append(p)
        if not pulled_scrollview and not pulled_flatlist:
            return m.group(0)
        if not kept:
            return ""
        joined = ", ".join(kept)
        return f'import {{ {joined} }} from "react-native";'

    new_src = pattern.sub(repl, src)
    if not pulled_scrollview and not pulled_flatlist:
        return None

    # Insert the new imports right after the last existing import line.
    lines = new_src.splitlines(keepends=True)
    last_import = -1
    for i, line in enumerate(lines):
        if line.startswith("import "):
            last_import = i
    insert_at = last_import + 1 if last_import >= 0 else 0
    inserts = []
    if pulled_scrollview:
        inserts.append(IMPORT_LINE + "\n")
    if pulled_flatlist:
        inserts.append(FLAT_IMPORT_LINE + "\n")
    for line in reversed(inserts):
        lines.insert(insert_at, line)
    return "".join(lines)


def main() -> None:
    touched = []
    for p in list(ROOT.rglob("*.tsx")) + list(ROOT.rglob("*.ts")):
        if "node_modules" in p.parts or ".expo" in p.parts:
            continue
        if p in SKIP:
            continue
        try:
            src = p.read_text()
        except Exception:
            continue
        new = transform(src)
        if new is not None and new != src:
            p.write_text(new)
            touched.append(str(p))
    print(f"Rewrote {len(touched)} files")
    for t in touched:
        print(" ", t)


if __name__ == "__main__":
    main()
