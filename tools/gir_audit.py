#!/usr/bin/env python3
"""Checks the extension source against the GNOME introspection data of this machine.

Argument counts are the job of the type gate (`tools/tsc_report.sh`); this tool checks
which namespace symbols the typelibs of THIS machine declare, which the published
type packages can get wrong.
Expects the GIR set in /tmp/gir51 (see AUDIT.md for the regeneration recipe).
Usage: gir_audit.py <source-dir> [--canary]
"""
import re
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
from pathlib import Path

GIR_DIR = Path("/tmp/gir51")
CORE = "{http://www.gtk.org/introspection/core/1.0}"

# Symbols that GJS adds on the JavaScript side; verified against the gjs resources
# on this machine (/usr/lib/libgjs.so: modules/core/overrides/Gio.js).
GJS_HELPERS = {
    "Gio.DBus",
    "Gio.DBusExportedObject",
    "GObject.registerClass",
    "GObject.signal_handler_block",
    "GObject.signal_handler_unblock",
    "GLib.idle_add",
    "GLib.timeout_add",
    "GLib.timeout_add_seconds",
    "GLib.spawn_command_line_async",
    "GLib.spawn_command_line_sync",
}

TYPE_TAGS = ("class", "interface", "enumeration", "bitfield", "flags", "record", "union", "constant", "function", "callback")
MEMBER_TAGS = ("method", "constructor", "virtual-method", "property", "signal", "member", "field", "constant")


def local(tag: str) -> str:
    return tag.split("}")[-1]


def parse_gir(path: Path):
    """Return (namespace, top_names, members) where members maps a type to its member names."""
    root = ET.parse(path).getroot()
    ns = root.attrib.get("namespace") or path.stem.split("-")[0]
    top, members = set(), {}

    for nsel in root.findall(CORE + "namespace"):
        ns = nsel.attrib.get("namespace", ns)
        for child in nsel:
            if local(child.tag) not in TYPE_TAGS:
                continue
            name = child.attrib.get("name")
            if not name:
                continue
            top.add(name)
            sub = members.setdefault(name, set())
            for m in child:
                if local(m.tag) in MEMBER_TAGS:
                    mn = m.attrib.get("name")
                    if mn:
                        sub.add(mn)
            if local(child.tag) in ("enumeration", "bitfield", "flags"):
                for m in child:
                    if local(m.tag) == "member":
                        sub.add(m.attrib.get("name"))

    return ns, top, members


def load_namespaces() -> dict:
    namespaces: dict[str, tuple[set, dict]] = {}
    for gir in sorted(GIR_DIR.glob("*.gir")):
        try:
            ns, top, members = parse_gir(gir)
        except ET.ParseError as exc:
            print(f"SKIP {gir.name}: {exc}", file=sys.stderr)
            continue
        entry = namespaces.setdefault(ns, {"top": set(), "members": {}})
        entry["top"] |= top
        for type_name, sub in members.items():
            entry["members"].setdefault(type_name, set())
            entry["members"][type_name] |= sub

    return {ns: (e["top"], e["members"]) for ns, e in namespaces.items()}


TOKEN = re.compile(r"\b(Meta|St|Clutter|Shell|Gtk|Gdk|Mtk|Gio|GLib|GObject|Pango|Adw|GioUnix)\.([A-Za-z_][A-Za-z0-9_]*)")


def missing_symbols(files, namespaces) -> dict:
    """namespace.symbol pairs that the typelibs do not declare."""
    gone: dict[str, list[str]] = {}
    for path in files:
        for line_no, line in enumerate(path.read_text().splitlines(), 1):
            for ns, sym in TOKEN.findall(line):
                if ns not in namespaces:
                    gone.setdefault(f"{ns}.{sym}", []).append(f"{path.name}:{line_no} (no gir for {ns})")
                    continue
                top, members = namespaces[ns]
                if sym in top or f"{ns}.{sym}" in GJS_HELPERS:
                    continue
                if any(sym in sub for sub in members.values()):
                    continue
                gone.setdefault(f"{ns}.{sym}", []).append(f"{path.name}:{line_no}")
    return gone


def source_files(src: Path) -> list[Path]:
    skip = {"node_modules", "target", "_build"}
    return sorted(f for f in src.rglob("*.ts") if not skip & set(f.parts))


def run(src: Path):
    namespaces = load_namespaces()
    files = source_files(src)

    print("=== 1. symbols the GNOME typelibs do not declare ===")
    gone = missing_symbols(files, namespaces)
    if not gone:
        print("  none")
    for sym, locs in sorted(gone.items()):
        print(f"  GONE   {sym:28s} {len(locs):3d}x  {', '.join(locs[:4])}")

    return len(gone)


def canary():
    """A synthetic source with removed APIs; without findings the check is vacuous."""
    target = Path(tempfile.mkdtemp()) / "canary.ts"
    target.write_text(
        """import Meta from 'gi://Meta';
import St from 'gi://St';

const icon = new St.Icon({ icon_type: St.IconType.FULLCOLOR });
const rect = new Meta.Rectangle({ x: 0, y: 0 });
"""
    )
    total = run(target.parent)
    print(f"\n=== 2. canary: findings on a source with removed APIs: {total} ===")
    if total < 2:
        print("  FAIL: the audit cannot detect removed symbols or wrong arity")
        return 1
    print("  PASS")
    return 0


def main():
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("shell")
    gone = run(src)
    code = 1 if gone else 0
    print(f"\nRESULT: {'FAIL' if code else 'PASS'} (gone={gone})")
    if "--canary" in sys.argv:
        code = max(code, canary())
    return code


sys.exit(main())
