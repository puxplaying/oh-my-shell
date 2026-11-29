#!/usr/bin/env bash
# Headless smoke test for the dialog programs: with no display they must fail cleanly,
# never crash. Constructing GTK widgets before the application runs aborts the process.
# Usage: bash tools/dialog_smoke.sh [build-dir]
set -uo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
build="${1:-$root/_build}"
rc=0

for entry in color_dialog/main.js floating_exceptions/main.js shortcuts/main.js; do
    file="$build/$entry"
    if [ ! -f "$file" ]; then
        echo "FAIL: missing $entry"
        rc=1
        continue
    fi

    out="$(env -u DISPLAY -u WAYLAND_DISPLAY timeout 15 gjs -m "$file" 2>&1)"
    code=$?

    if [ "$code" -ge 128 ] && [ "$code" -ne 124 ] && [ "$code" -ne 143 ]; then
        echo "FAIL: $entry died with signal $((code - 128))"
        printf '%s\n' "$out" | head -3
        rc=1
    elif printf '%s\n' "$out" | grep -qE 'versions available|CRITICAL|Gtk-ERROR|TypeError'; then
        echo "FAIL: $entry reports a gi or gtk problem"
        printf '%s\n' "$out" | head -3
        rc=1
    else
        # without a display the app waits for activation; staying alive is the pass
        echo "PASS: $entry survives the display-less run (exit $code)"
    fi
done

exit "$rc"
