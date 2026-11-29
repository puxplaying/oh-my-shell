#!/usr/bin/gjs -m

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';

import { build_shortcuts_ui } from './window_ui.js';

function main(): number {
    const application = new Adw.Application({
        application_id: 'org.gnome.shell.extensions.pop-shell.shortcuts',
    });

    // GTK widgets need the application running, so the window is built on activate
    application.connect('activate', () => {
        const settings = new Gio.Settings({ schema_id: 'org.gnome.shell.extensions.pop-shell' });
        build_shortcuts_ui(application, settings).window.present();
    });

    return application.run(null);
}

main();
