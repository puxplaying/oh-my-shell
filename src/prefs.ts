import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import { ExtensionPreferences } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import * as settings from './settings.js';
import * as log from './log.js';
import * as focus from './focus.js';

export default class PopShellPreferences extends ExtensionPreferences {
    override async fillPreferencesWindow(window: Adw.PreferencesWindow) {
        const ext = new settings.ExtensionSettings();

        window.add(tiling_page(ext));
        window.add(mouse_page(ext));
        window.add(diagnostics_page(ext));
    }
}

function tiling_page(ext: settings.ExtensionSettings): Adw.PreferencesPage {
    const page = new Adw.PreferencesPage({ title: 'Tiling', icon_name: 'preferences-system-windows-symbolic' });

    const behavior = new Adw.PreferencesGroup({ title: 'Behavior' });
    behavior.add(switch_row('Snap to grid (floating mode)', () => ext.snap_to_grid(), (v) => ext.set_snap_to_grid(v)));
    behavior.add(switch_row('Smart gaps', () => ext.smart_gaps(), (v) => ext.set_smart_gaps(v)));
    behavior.add(
        switch_row('Stack windows by dragging', () => ext.stacking_with_mouse(), (v) =>
            ext.set_stacking_with_mouse(v),
        ),
    );
    behavior.add(
        switch_row('Allow launcher over fullscreen windows', () => ext.fullscreen_launcher(), (v) =>
            ext.set_fullscreen_launcher(v),
        ),
    );
    page.add(behavior);

    const gaps = new Adw.PreferencesGroup({ title: 'Gaps', description: 'Sizes in pixels' });
    gaps.add(spin_row('Outer gap', 0, 128, () => ext.gap_outer(), (v) => ext.set_gap_outer(v)));
    gaps.add(spin_row('Inner gap', 0, 128, () => ext.gap_inner(), (v) => ext.set_gap_inner(v)));
    gaps.add(spin_row('Max window width (0 disables)', 0, 8192, () => ext.max_window_width(), (v) =>
        ext.set_max_window_width(v),
    ));
    page.add(gaps);

    return page;
}

function mouse_page(ext: settings.ExtensionSettings): Adw.PreferencesPage {
    const page = new Adw.PreferencesPage({ title: 'Mouse', icon_name: 'input-mouse-symbolic' });

    const group = new Adw.PreferencesGroup();
    group.add(
        switch_row('Mouse cursor follows active window', () => ext.mouse_cursor_follows_active_window(), (v) =>
            ext.set_mouse_cursor_follows_active_window(v),
        ),
    );
    group.add(
        combo_row(
            'Cursor position on focus',
            Object.values(focus.FocusPosition),
            () => ext.mouse_cursor_focus_location(),
            (v) => ext.set_mouse_cursor_focus_location(v),
        ),
    );
    group.add(
        switch_row('Handle minimized to tray windows', () => ext.show_skiptaskbar(), (v) =>
            ext.set_show_skiptaskbar(v),
        ),
    );
    page.add(group);

    return page;
}

function diagnostics_page(ext: settings.ExtensionSettings): Adw.PreferencesPage {
    const page = new Adw.PreferencesPage({ title: 'Diagnostics', icon_name: 'dialog-information-symbolic' });

    const group = new Adw.PreferencesGroup();
    group.add(
        combo_row(
            'Log level',
            Object.keys(log.LOG_LEVELS).filter((name) => Number.isNaN(Number(name))),
            () => ext.log_level(),
            (v) => ext.set_log_level(v),
        ),
    );
    page.add(group);

    return page;
}

/** A row whose change writes the setting and flushes it to disk. */
function switch_row(title: string, get: () => boolean, set: (value: boolean) => void): Adw.SwitchRow {
    const row = new Adw.SwitchRow({ title, active: get() });

    row.connect('notify::active', () => {
        set(row.active);
        Gio.Settings.sync();
    });

    return row;
}

function spin_row(title: string, min: number, max: number, get: () => number, set: (value: number) => void): Adw.SpinRow {
    const row = new Adw.SpinRow({
        title,
        adjustment: new Gtk.Adjustment({
            value: get(),
            lower: min,
            upper: max,
            step_increment: 1,
            page_increment: 10,
        }),
    });

    row.connect('notify::value', () => {
        set(row.value);
        Gio.Settings.sync();
    });

    return row;
}

function combo_row(title: string, names: string[], get: () => number, set: (value: number) => void): Adw.ComboRow {
    const row = new Adw.ComboRow({
        title,
        model: new Gtk.StringList({ strings: names }),
        selected: get(),
    });

    row.connect('notify::selected-item', () => {
        set(row.selected);
        Gio.Settings.sync();
    });

    return row;
}
