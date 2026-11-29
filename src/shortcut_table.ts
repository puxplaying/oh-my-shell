import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';

import { group_bindings } from './shortcut_format.js';
import { SHORTCUT_GROUPS } from './shortcut_entries.js';

export interface ShortcutRow {
    label: string;
    /** one readable line, empty when the action has no binding */
    value: string;
}

export interface ShortcutSection {
    title: string;
    rows: ShortcutRow[];
}

/** GTK's canonical form for one raw binding, e.g. "<Primary><Super>j". */
function accel_name(raw: string): string {
    const [, keyval, mods] = Gtk.accelerator_parse(raw);
    return Gtk.accelerator_name(keyval ?? 0, mods ?? 0);
}

export function sections(settings: Gio.Settings): ShortcutSection[] {
    return SHORTCUT_GROUPS.map((group) => ({
        title: group.title,
        rows: group.entries.map((entry) => ({
            label: entry.label,
            value: group_bindings(settings.get_strv(entry.key), accel_name),
        })),
    }));
}

/** The same content as the window, as plain text. */
export function format_table(settings: Gio.Settings): string {
    const lines: string[] = [];

    for (const section of sections(settings)) {
        lines.push(section.title);
        for (const row of section.rows) {
            lines.push(`${row.label}\t${row.value || 'not assigned'}`);
        }
    }

    return lines.join('\n');
}
