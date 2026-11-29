import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';

import { sections } from '../shortcut_table.js';

export interface ShortcutUi {
    window: Adw.PreferencesWindow;
    /** the accelerator labels in row order; the layout probe reads these */
    values: Gtk.Label[];
}

/** The longest value decides the column width, so nothing wraps. */
function column_width(rows: Array<{ value: string }>): number {
    let width = 'not assigned'.length;
    for (const row of rows) width = Math.max(width, row.value.length);
    return width;
}

export function build_shortcuts_ui(application: Adw.Application, settings: Gio.Settings): ShortcutUi {
    const all = sections(settings);
    const width = column_width(all.flatMap((section) => section.rows));

    const window = new Adw.PreferencesWindow({
        application,
        title: 'Pop Shell Keyboard Shortcuts',
        search_enabled: true,
        // wide enough that the longest description and the longest value fit side by side
        default_width: 880,
        default_height: 720,
    });

    const values: Gtk.Label[] = [];

    for (const section of all) {
        const page = new Adw.PreferencesPage({ title: section.title, name: section.title });
        const group = new Adw.PreferencesGroup();

        for (const row of section.rows) {
            const value = new Gtk.Label({
                label: row.value || 'not assigned',
                width_chars: width,
                max_width_chars: width,
                xalign: 1,
            });
            value.add_css_class('dim-label');
            value.set_selectable(true);
            values.push(value);

            const action = new Adw.ActionRow({ title: row.label, title_lines: 1 });
            action.add_suffix(value);
            action.set_activatable(false);
            group.add(action);
        }

        page.add(group);
        window.add(page);
    }

    return { window, values };
}
