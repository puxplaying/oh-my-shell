import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import { format_bindings } from './shortcut_format.js';
import { SHORTCUT_GROUPS } from './shortcut_entries.js';

const SCHEMA = 'org.gnome.shell.extensions.pop-shell';

let dialog: Adw.PreferencesWindow | null = null;

/** GTK's canonical form for one raw binding, e.g. "<Primary><Super>j". */
function accel_name(raw: string): string {
    const [, keyval, mods] = Gtk.accelerator_parse(raw);
    return Gtk.accelerator_name(keyval ?? 0, mods ?? 0);
}

export function show_shortcuts(): void {
    if (dialog) {
        dialog.present();
        return;
    }

    Adw.StyleManager.get_default();

    const settings = new Gio.Settings({ schema_id: SCHEMA });
    dialog = new Adw.PreferencesWindow({
        title: _('Pop Shell Keyboard Shortcuts'),
        default_width: 640,
        default_height: 720,
    });

    dialog.connect('close-request', () => {
        dialog = null;
    });

    for (const group of SHORTCUT_GROUPS) {
        const page = new Adw.PreferencesPage({ title: group.title, name: group.title });
        const section = new Adw.PreferencesGroup();

        for (const entry of group.entries) {
            const bindings = format_bindings(settings.get_strv(entry.key), accel_name);

            const label = new Gtk.Label({ label: bindings || _('not assigned'), wrap: true });
            label.set_xalign(1);
            label.add_css_class('dim-label');
            label.set_selectable(true);

            const row = new Adw.ActionRow({ title: _(entry.label) });
            row.add_suffix(label);
            row.set_activatable(false);
            section.add(row);
        }

        page.add(section);
        dialog.add(page);
    }

    dialog.show();
}

/** Writes the shortcut list to stdout, for tests and for a terminal reader. */
export function print_shortcuts(settings: Gio.Settings): string {
    const lines: string[] = [];

    for (const group of SHORTCUT_GROUPS) {
        lines.push(group.title);
        for (const entry of group.entries) {
            const bindings = format_bindings(settings.get_strv(entry.key), accel_name);
            lines.push(`  ${entry.label}\t${bindings || 'not assigned'}`);
        }
    }

    return lines.join('\n');
}
