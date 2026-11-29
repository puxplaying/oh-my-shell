#!/usr/bin/env bash
# Visible nested GNOME session with the built extension, in an isolated HOME so the
# real session settings are never touched. Ctrl+C in the nested window ends it.
set -uo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
nested="$root/.nested"
uuid="pop-shell@system76.com"

if [ ! -d "$root/_build" ]; then
    echo "run make compile first" >&2
    exit 1
fi

mkdir -p "$nested/run" "$nested/.local/share/gnome-shell/extensions"
rm -rf "$nested/.local/share/gnome-shell/extensions/$uuid"
cp -r "$root/_build" "$nested/.local/share/gnome-shell/extensions/$uuid"

export GNOME_SETUP_DISABLED=1
export NO_AT_BRIDGE=1

env HOME="$nested" XDG_RUNTIME_DIR="$nested/run" dbus-run-session -- bash -c "
    gsettings set org.gnome.shell enabled-extensions \"['$uuid']\"
    gsettings set org.gnome.shell.extensions.pop-shell log-level 4
    gnome-shell --devkit --wayland --virtual-monitor 1280x800
"
