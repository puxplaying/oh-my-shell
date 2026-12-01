# Oh My Shell

Keyboard-driven tiling and stacking for GNOME Shell, implemented as a shell extension.
Windows are arranged by algorithms instead of manual dragging: automatic tiling, stacks
(tabbed groups), gaps, and an active-window hint.

## Fork status

This is a hard fork of [pop-os/shell](https://github.com/pop-os/shell), which stopped
receiving commits on 2026-03-31 (`7898b65`, GNOME 50). The fork lives on branch `main`,
keeps the UUID `pop-shell@system76.com` and the schema
`org.gnome.shell.extensions.pop-shell` so existing settings carry over, and supports
GNOME **51 and newer** only (X11 paths and older-shell compatibility were removed).

The project name is Oh My Shell. The UUID, the settings schema, the D-Bus interface, the CSS
style classes and the icon file names keep the old spelling on purpose: renaming them would drop
existing user settings and break the programs that talk to the extension over D-Bus.

## Requirements

- GNOME Shell >= 51, gjs, GNU Make
- Node.js with npm (TypeScript and the `@girs/*-51` type packages from `node_modules`)
- GNOME's default shortcuts must be remapped for the Super-based bindings to reach the
  extension. A distribution package ships schema overrides for that; `make local-install`
  installs the extension itself, and the remapping you have to do in GNOME Settings.
  GNOME 51 claims `Super` + `s` for its Quick Settings panel, so the overrides clear that
  binding and hand it to the stack toggle.

![Tiled windows](./screenshot.webp)

## Build and install

```bash
npm ci              # typescript + the GNOME API type packages
make                # type check, then build into _build/
make local-install  # install into ~/.local/share/gnome-shell/extensions and enable
make zip-file       # extension zip for Extension Manager
make debug          # nested GNOME session with the installed extension
make uninstall
```

Reload the extension in a running session without logging out:

```bash
gnome-extensions disable pop-shell@system76.com && gnome-extensions enable pop-shell@system76.com
```

Type checking is part of `make`. It uses the introspection types of GNOME 51, so a call
to an API that no longer exists fails the build instead of failing at runtime.

## Keyboard shortcuts

Direction keys are `Left/h`, `Down/j`, `Up/k`, `Right/l` (also on the numpad).

| Action | Shortcut |
|---|---|
| Toggle automatic tiling | `Super` + `y` |
| Adjustment mode (move/resize/swap overlay) | `Super` + `Return`, accept `Return`, cancel `Esc` |
| Move window in adjustment mode | `Direction` |
| Resize window in adjustment mode | `Shift` + `Direction` |
| Swap window in adjustment mode | `Ctrl` + `Direction` |
| Float / tile the focused window | `Super` + `g` |
| Focus window by direction | `Super` + `Direction` |
| Toggle stack of the focused window | `Super` + `s` |
| Toggle stack orientation | `Super` + `o` |
| Move window to next/previous workspace | `Super` + `Shift` + `Up/Down` |
| Move window to another monitor | `Super` + `Shift` + `Left/Right` |

Defaults live in `schemas/org.gnome.shell.extensions.pop-shell.gschema.xml` and appear in
the keyboard panels of GNOME Settings through the category files in `keybindings/`. The
extension's button in the top bar has a "Keyboard Shortcuts" entry that lists the current binding of
every action, including the ones you changed yourself; bindings that share their modifiers are
shown on one line, for example `Ctrl + Super: Down, Num Down, j`.

## Settings

Gaps (inner/outer), max window width, smart gaps, snap to grid, stacking by drag,
active hint and its radius and color, minimized-to-tray windows, mouse cursor follows focus,
log level. Panel menu: automatic tiling, floating exceptions, keyboard shortcuts, preferences,
active hint, border radius, gaps. Preferences window:
`gnome-extensions prefs pop-shell@system76.com`.

Starting applications is left to GNOME's own overview and app grid; this fork dropped the
upstream launcher overlay.

## Testing

See `TESTING.md`: machine gates (type check, symbol audit, build, nested session) plus
the functional checklist.

## Packaging

Arch: `packaging/gnome-shell-extension-oh-my-shell-git` in this repository, built with
`makepkg`. Fedora, openSUSE and Gentoo packages of the original project are
unaffected by this fork and untested.

## License

GPL-3.0-or-later, same as upstream.
