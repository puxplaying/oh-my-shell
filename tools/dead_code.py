#!/usr/bin/env python3
"""Lists exported symbols in src/ that nothing else references."""
import re
import sys
from pathlib import Path

SRC = Path(sys.argv[1] if len(sys.argv) > 1 else "src")

files = sorted(SRC.rglob("*.ts"))
texts = {f: f.read_text() for f in files}

DEF = re.compile(r"^\s*export\s+(?:default\s+)?(?:abstract\s+)?(?:const|let|var|function|class|interface|type|enum)\s+(\w+)", re.MULTILINE)
USE = re.compile(r"\b(\w+)\b")

rows = []
for path, text in texts.items():
    for name in DEF.findall(text):
        external = 0
        for other, other_text in texts.items():
            if other == path:
                continue
            external += len([m for m in USE.findall(other_text) if m == name])
        # a name that only appears in its own file is only reachable through imports of that file
        own = len([m for m in USE.findall(text) if m == name])
        rows.append((external, own, name, str(path)))

rows.sort()
print("=== exported symbols with no reference outside their own file ===")
for external, own, name, path in rows:
    if external == 0:
        print(f"  {name:26s} {path}  (own-file uses: {own})")
print(f"total exports: {len(rows)}, unreferenced: {sum(1 for e, _, _, _ in rows if e == 0)}")
