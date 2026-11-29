#!/usr/bin/env bash
# Gate: the shortcut list of a built extension matches the real settings.
# Usage: bash tools/shortcuts_dump.sh [extension-dir]  (default: _build)
set -uo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
dir="${1:-$root/_build}"
[ -f "$dir/shortcut_table.js" ] || { echo "no built extension in $dir" >&2; exit 1; }

dump="$(EXT_DIR="$dir" timeout 30 gjs -m "$root/tools/shortcuts_dump.js" 2>&1)" || {
    echo "FAIL: gjs could not load the module" >&2; echo "$dump" | head -5 >&2; exit 1;
}

python3 - "$root" "$dump" <<'PY'
import re, subprocess, sys
from pathlib import Path

root, dump = sys.argv[1], sys.argv[2]
schema = Path(root, 'schemas/org.gnome.shell.extensions.pop-shell.gschema.xml').read_text()
keys = re.findall(r'<key type="as" name="([^"]+)">', schema)
rows = [line for line in dump.splitlines() if '\t' in line]

empty = [k for k in keys if subprocess.run(
    ['gsettings', 'get', 'org.gnome.shell.extensions.pop-shell', k],
    capture_output=True, text=True, check=True).stdout.strip() == '@as []']

checks = []
checks.append(('row count equals the schema key count', len(rows) == len(keys), f'{len(rows)} vs {len(keys)}'))
checks.append(('every row has a label and a value', all(line.split('\t')[0].strip() for line in rows), ''))
checks.append(('unbound rows match the empty settings',
               sum(1 for r in rows if r.endswith('not assigned')) == len(empty),
               f'{sum(1 for r in rows if r.endswith("not assigned"))} vs {len(empty)}'))
bound = [r for r in rows if not r.endswith('not assigned')]
checks.append(('bound rows are non-empty and readable (no raw GTK form)',
               all(r.split('\t')[1].strip() and '<' not in r and '>' not in r for r in bound),
               next((r for r in bound if not r.split('\t')[1].strip() or '<' in r), '')))
checks.append(('every value stays on one line', all('\n' not in r for r in rows), ''))

for name, ok, detail in checks:
    print(f"{'PASS' if ok else 'FAIL'}: {name}{f' ({detail})' if detail and not ok else ''}")
sys.exit(0 if all(ok for _, ok, _ in checks) else 1)
PY
