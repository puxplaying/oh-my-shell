import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';

import { sections } from '../shortcut_table.js';

/** Tab icons of the shortcut window; a missing name would render "image-missing". */
export const PAGE_ICONS: Record<string, string> = {
    Tiling: 'view-dual-symbolic',
    'Navigate windows': 'input-keyboard-symbolic',
    'Move, resize, and swap windows': 'object-flip-horizontal-symbolic',
};

export const FALLBACK_ICON = 'preferences-desktop-keyboard-shortcuts-symbolic';

export interface ShortcutUi {
    window: Adw.PreferencesWindow;
    /** the accelerator labels and their rows in table order; the layout probe reads these */
    values: Gtk.Label[];
    rows: Adw.ActionRow[];
}

export function build_shortcuts_ui(application: Adw.Application, settings: Gio.Settings): ShortcutUi {
    const all = sections(settings);

    const window = new Adw.PreferencesWindow({
        application,
        title: 'Oh My Shell Keyboard Shortcuts',
        search_enabled: true,
        // wide enough that the longest description and the longest value fit side by side
        default_width: 1040,
        default_height: 720,
    });

    const values: Gtk.Label[] = [];
    const rows: Adw.ActionRow[] = [];

    for (const section of all) {
        const page = new Adw.PreferencesPage({
            title: section.title,
            name: section.title,
            icon_name: PAGE_ICONS[section.title] ?? FALLBACK_ICON,
        });
        const group = new Adw.PreferencesGroup();

        for (const row of section.rows) {
            // every value asks only for its own width, so the description keeps the rest of the row
            const width = Math.max((row.value || 'not assigned').length, 8);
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
            rows.push(action);
        }

        page.add(group);
        window.add(page);
    }

    return { window, values, rows };
}
