#!/bin/bash
# Nested headless GNOME session for the fork build. Run it with the temp HOME set BEFORE
# dbus-run-session, otherwise the dconf writer uses the real session HOME:
#   env HOME=/tmp/popshell-nested XDG_RUNTIME_DIR=/tmp/popshell-nested/run \
#     timeout -s TERM 60 dbus-run-session -- bash tools/nested_test.sh
set -uo pipefail
export HOME=/tmp/popshell-nested XDG_RUNTIME_DIR=/tmp/popshell-nested/run
unset WAYLAND_DISPLAY DISPLAY

gsettings set org.gnome.shell enabled-extensions "['pop-shell@system76.com']"
gsettings set org.gnome.shell.extensions.pop-shell log-level 4

gnome-shell --headless --wayland --virtual-monitor 1280x800 > /tmp/nested7.log 2>&1 &
pid=$!

sleep 14
gdbus call --session --dest org.gnome.Shell.Extensions \
  --object-path /org/gnome/Shell/Extensions \
  --method org.gnome.Shell.Extensions.ListExtensions > /tmp/ext_state.txt 2>&1
kill "$pid" 2>/dev/null
wait "$pid" 2>/dev/null

echo "=== extension state (ACTIVE expected) ==="
python3 - <<'PY'
import re
text = open("/tmp/ext_state.txt").read()
start = text.find("'pop-shell@system76.com'")
chunk = text[start:start + 700] if start >= 0 else ""
STATE = {1: 'ACTIVE', 2: 'INACTIVE', 3: 'ERROR', 4: 'OUT_OF_DATE', 5: 'DOWNLOADING', 6: 'INITIALIZED', 7: 'DEACTIVATING', 8: 'ACTIVATING'}
for key in ("state", "enabled", "error"):
    m = re.search(rf"'{key}': <([^>]*)>", chunk)
    value = m.group(1) if m else "MISSING"
    if key == "state" and value.isdigit():
        value = f"{value} ({STATE.get(int(value), '?')})"
    print(f"{key}: {value}")
PY

echo "=== pop-shell log lines ==="
grep -i "pop-shell" /tmp/nested7.log | head -12

echo "=== pop-shell runtime errors (count must be 0) ==="
PATTERN='GNOME Shell-CRITICAL|Gjs-CRITICAL|JS ERROR|TypeError|is not a function|No property'
grep -nE "$PATTERN" /tmp/nested7.log | grep -i 'pop-shell' | head -12
echo "count: $(grep -nE "$PATTERN" /tmp/nested7.log | grep -ic 'pop-shell')"
other=$(grep -nE "$PATTERN" /tmp/nested7.log | grep -ivc 'pop-shell')
if [ "$other" -gt 0 ]; then
  echo "unrelated criticals in the session (not ours): $other"
  grep -nE "$PATTERN" /tmp/nested7.log | grep -iv 'pop-shell' | head -3
fi
