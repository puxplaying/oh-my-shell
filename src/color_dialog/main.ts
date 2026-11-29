#!/usr/bin/gjs -m

import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk?version=4.0';

import { ExtensionSettings } from '../settings.js';

const DEFAULT_HINT_COLOR = 'rgba(251, 184, 108, 1)'; // pop orange

/** Opens the color chooser and writes the selection into the extension's settings. */
function launch_color_dialog(application: Gtk.Application, settings: ExtensionSettings) {
    const parent = new Gtk.ApplicationWindow({
        application,
        title: 'Choose Color',
        modal: true,
        visible: false,
    });

    const rgba = new Gdk.RGBA();
    if (!rgba.parse(settings.hint_color_rgba())) {
        rgba.parse(DEFAULT_HINT_COLOR);
    }

    const dialog = new Gtk.ColorDialog({ title: 'Choose Color', with_alpha: true });

    dialog.choose_rgba(parent, rgba, null, (_source: GObject.Object | null, result: Gio.AsyncResult) => {
        try {
            settings.set_hint_color_rgba(dialog.choose_rgba_finish(result).to_string());
            Gio.Settings.sync();
        } catch {
            // the dialog was dismissed without a selection
        }

        parent.close();
        application.quit();
    });
}

function main(): number {
    const application = new Gtk.Application({
        application_id: 'org.gnome.shell.extensions.pop-shell.color-dialog',
    });

    const settings = new ExtensionSettings();
    application.connect('activate', () => launch_color_dialog(application, settings));

    return application.run(null);
}

main();
