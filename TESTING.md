# Testing

Two parts: the machine gates that decide whether a change can be proposed at all, and the
functional checklist for a manual round in a real session.

## Machine gates

Run them from the fork root. All of them must pass; `tsc` alone is not enough, because the
published type packages do not model every runtime change (dropped widget properties are the
example), so the nested session is part of the gate set.

| gate | command | pass |
|---|---|---|
| types | `docker exec -w "$PWD" toolbox bash tools/tsc_report.sh` | `total: 0` |
| symbol audit | `python3 tools/gir_audit.py . --canary` | `RESULT: PASS`, canary non-zero |
| build + unit tests | `docker exec -w "$PWD" toolbox make all` | exit 0, unit tests pass |
| shortcut list | `bash tools/shortcuts_dump.sh` | every line PASS, exit 0 |
| dialogs headless | `bash tools/dialog_smoke.sh` | every line PASS, exit 0 |
| shortcut layout | `EXT_DIR="$PWD/_build" timeout 40 gjs -m tools/layout_probe.js` | `RESULT: PASS` |
| nested session | see below | extension ACTIVE, zero extension error lines |
| live journal | `journalctl --user --since "1 hour ago" \| grep pop-shell@system76.com` | no warning lines |

`EXT_DIR` must be an absolute path, gjs resolves a relative one against nothing and fails with
"Unable to load file async".

Nested session (isolated HOME, private bus; the environment must be set before
`dbus-run-session`, otherwise the settings writer uses the real session HOME):

```bash
rm -rf /tmp/oh-my-shell-nested
mkdir -p /tmp/oh-my-shell-nested/run /tmp/oh-my-shell-nested/.local/share/gnome-shell/extensions
cp -r _build /tmp/oh-my-shell-nested/.local/share/gnome-shell/extensions/pop-shell@system76.com
env HOME=/tmp/oh-my-shell-nested XDG_RUNTIME_DIR=/tmp/oh-my-shell-nested/run \
  timeout -s TERM 60 dbus-run-session -- bash tools/nested_test.sh
```

Exit 124/143 from the timeout is the expected end of the run. For a visible session use
`make debug`, which runs the devkit compositor in `.nested` with its own HOME, so the
panel menu and the dialogs can be clicked without touching the real session.

## Functional checklist

Use a real session with at least two displays, active hint on, and a few different window sizes.

### Tiling

- [ ] `Super` + `y` turns auto-tiling off and on; new windows follow the state
- [ ] `Super` + `Return` enters adjustment mode; direction, `Shift` + direction (resize),
      `Ctrl` + direction (swap) behave; `Return` accepts, `Esc` cancels
- [ ] `Super` + `g` floats a window and puts it back into the tree
- [ ] `Super` + `Direction` moves focus
- [ ] Mouse drag tiles into place; drop onto a window tiles beside it
- [ ] Minimize detaches the window and remaining windows retile; unminimize re-tiles it
- [ ] Maximize covers the tiled area, unmaximize retiles into place (keyboard and mouse)
- [ ] Fullscreen removes the hint and the tile; leaving it restores both
- [ ] `Super` + `o` toggles the stack/fork orientation

### Stacking

- [ ] A window can be stacked with `Super` + `s` and unstacked with `Super` + `s`
- [ ] Unstacking from a stack with several windows works (the bug fixed by upstream PR 1831)
- [ ] Unstacking the last window leaves the tree intact
- [ ] Stack tabs switch on click and on keyboard; resizing a stack resizes its children
- [ ] Lock and unlock: the stack survives and windows do not move
- [ ] Fullscreen inside a stack, then quit: the remaining tabs stay visible

### Workspaces and displays

- [ ] `Super` + `Shift` + `Up/Down` moves a window between workspaces and both re-tile
- [ ] Mouse drag to another workspace / monitor works
- [ ] `Super` + `Shift` + `Left/Right` moves a window between monitors
- [ ] Removing all windows from a middle workspace leaves the workspace count and tiling sane
- [ ] Plugging or unplugging a display re-tiles without moving windows at random

### Panel menu and shortcut list

- [ ] The extension's button in the top bar opens a menu with: automatic tiling, floating
      exceptions, keyboard shortcuts, preferences, active hint, radius, color, gaps
- [ ] "Keyboard Shortcuts" opens an Adwaita window listing every action with its current
      binding; an unbound action shows "not assigned"
- [ ] Changing a binding in GNOME Settings changes the row in that window
- [ ] "Preferences" opens the preferences window
- [ ] The gap and radius entries: typing a number applies it, `Return`/arrow keys step the
      value, and clicking the row does not close the menu

### Floating exceptions

- [ ] Panel menu "Floating Window Exceptions" opens the Adwaita dialog
- [ ] Adding a window and an app exception floats them immediately and on the next start
- [ ] Removing an exception stops floating; the system exception list toggles and reports
      `MODIFIED` to the extension
- [ ] "Select" closes the dialog and highlights the window chooser in the overview

### Preferences

- [ ] `gnome-extensions prefs pop-shell@system76.com` opens the Adwaita window with all groups
- [ ] Gaps, max width, smart gaps, snap-to-grid, stacking, cursor behavior and log level apply
      without a shell restart
- [ ] Hint color chooser writes `hint-color-rgba` and the border/hint updates live
