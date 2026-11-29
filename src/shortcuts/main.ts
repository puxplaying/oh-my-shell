#!/usr/bin/gjs -m

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';

import { sections } from '../shortcut_table.js';

const SCHEMA = 'org.gnome.shell.extensions.pop-shell';
const TITLE = 'Pop Shell Keyboard Shortcuts';

function main(): number {
    const application = new Adw.Application({
        application_id: 'org.gnome.shell.extensions.pop-shell.shortcuts',
    });

    // GTK widgets need the application running, so the window is built on activate
    application.connect('activate', () => {
        const settings = new Gio.Settings({ schema_id: SCHEMA });

        const window = new Adw.PreferencesWindow({
            application,
            title: TITLE,
            search_enabled: true,
            default_width: 640,
            default_height: 720,
        });

        for (const section of sections(settings)) {
            const page = new Adw.PreferencesPage({ title: section.title, name: section.title });
            const group = new Adw.PreferencesGroup();

            for (const row of section.rows) {
                const value = new Gtk.Label({
                    label: row.value || 'not assigned',
                    wrap: true,
                    max_width_chars: 16,
                    xalign: 1,
                });
                value.add_css_class('dim-label');
                value.set_selectable(true);

                const action = new Adw.ActionRow({ title: row.label, title_lines: 1 });
                action.add_suffix(value);
                action.set_activatable(false);
                group.add(action);
            }

            page.add(group);
            window.add(page);
        }

        window.present();
    });

    return application.run(null);
}

main();
