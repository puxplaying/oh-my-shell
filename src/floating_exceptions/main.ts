#!/usr/bin/gjs -m

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GioUnix from 'gi://GioUnix';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk?version=4.0';

import * as Config from '../config.js';

const WM_CLASS_ID = 'org.gnome.shell.extensions.pop-shell.exceptions';
const TITLE = 'Floating Window Exceptions';

interface SelectWindow {
    tag: 'select';
}

interface SwitchPage {
    tag: 'switch-page';
    page: 'main' | 'exceptions';
}

interface ToggleException {
    tag: 'toggle-exception';
    wmclass: string | undefined;
    wmtitle: string | undefined;
    enable: boolean;
}

interface RemoveException {
    tag: 'remove-exception';
    wmclass: string | undefined;
    wmtitle: string | undefined;
}

type Event = SelectWindow | SwitchPage | ToggleException | RemoveException;

/** One line per event, read by the extension from our standard output. */
const STDOUT = new Gio.DataOutputStream({
    base_stream: new GioUnix.OutputStream({ fd: 1 }),
});

function println(message: string): void {
    STDOUT.put_string(message + '\n', null);
}

function rule_title(wmclass: string | undefined, wmtitle: string | undefined): string {
    return wmtitle === undefined ? (wmclass ?? '') : `${wmclass} / ${wmtitle}`;
}

/** Wraps a preferences page in a toolbar with a header. */
function toolbar_with(header: Gtk.Widget, content: Adw.PreferencesPage): Adw.ToolbarView {
    const toolbar = new Adw.ToolbarView();
    toolbar.add_top_bar(header);
    toolbar.content = content;
    return toolbar;
}

const MainPage = GObject.registerClass(class MainPage extends Adw.NavigationPage {
    private readonly exceptions: Adw.PreferencesGroup;

    constructor(callback: (event: Event) => void) {
        super({ title: TITLE });

        const preferences = new Adw.PreferencesPage();

        const new_group = new Adw.PreferencesGroup({ description: 'Add an exception by selecting an open window.' });
        const add_button = new Adw.ButtonRow({ title: 'New exception', start_icon_name: 'list-add-symbolic' });
        add_button.connect('activated', () => callback({ tag: 'select' }));
        new_group.add(add_button);
        preferences.add(new_group);

        this.exceptions = new Adw.PreferencesGroup({ title: 'Your exceptions' });
        preferences.add(this.exceptions);

        const system_row = new Adw.ActionRow({
            title: 'System Exceptions',
            subtitle: 'Updated based on validated user reports.',
            activatable: true,
        });
        system_row.add_suffix(new Gtk.Image({ icon_name: 'go-next-symbolic' }));
        system_row.connect('activated', () => callback({ tag: 'switch-page', page: 'exceptions' }));

        const system_group = new Adw.PreferencesGroup();
        system_group.add(system_row);
        preferences.add(system_group);

        this.child = toolbar_with(new Adw.HeaderBar(), preferences);
    }

    add_rule(wmclass: string | undefined, wmtitle: string | undefined, remove: () => void): void {
        const row = new Adw.ActionRow({ title: rule_title(wmclass, wmtitle) });

        const button = new Gtk.Button({
            icon_name: 'edit-delete-symbolic',
            valign: Gtk.Align.CENTER,
            tooltip_text: 'Remove exception',
        });

        button.connect('clicked', () => {
            this.exceptions.remove(row);
            remove();
        });

        row.add_suffix(button);
        row.activatable_widget = button;
        this.exceptions.add(row);
    }
});

const ExceptionsPage = GObject.registerClass(class ExceptionsPage extends Adw.NavigationPage {
    private readonly rules: Adw.PreferencesGroup;

    constructor(callback: (event: Event) => void) {
        super({ title: 'System Exceptions' });

        const preferences = new Adw.PreferencesPage({ description: 'Turning an exception off tiles those windows.' });
        this.rules = new Adw.PreferencesGroup();
        preferences.add(this.rules);

        const header = new Adw.HeaderBar();
        const back = new Gtk.Button({ icon_name: 'go-previous-symbolic' });
        back.connect('clicked', () => callback({ tag: 'switch-page', page: 'main' }));
        header.pack_start(back);

        this.child = toolbar_with(header, preferences);
    }

    add_rule(
        wmclass: string | undefined,
        wmtitle: string | undefined,
        enabled: boolean,
        callback: (event: Event) => void,
    ): void {
        const row = new Adw.SwitchRow({ title: rule_title(wmclass, wmtitle), active: enabled });

        row.connect('notify::active', () => {
            callback({ tag: 'toggle-exception', wmclass, wmtitle, enable: row.active });
        });

        this.rules.add(row);
    }
});

function main(): number {
    const application = new Adw.Application({ application_id: WM_CLASS_ID });

    // GTK is only usable after the application starts, so the whole UI is built on activate
    application.connect('activate', () => {
        const config = new Config.Config();
        config.reload();

        const nav = new Adw.NavigationView();
        let main_page: InstanceType<typeof MainPage>;

        const event_handler = (event: Event) => {
            switch (event.tag) {
                case 'select':
                    println('SELECT');
                    application.quit();
                    break;
                case 'switch-page':
                    if (event.page === 'main') {
                        nav.pop();
                    } else {
                        nav.push(main_page);
                    }
                    break;
                case 'toggle-exception':
                    config.toggle_system_exception(event.wmclass, event.wmtitle, !event.enable);
                    println('MODIFIED');
                    break;
                case 'remove-exception':
                    config.remove_user_exception(event.wmclass, event.wmtitle);
                    println('MODIFIED');
                    break;
            }
        };

        main_page = new MainPage(event_handler);
        const exceptions_page = new ExceptionsPage(event_handler);

        for (const rule of Config.DEFAULT_FLOAT_RULES) {
            exceptions_page.add_rule(rule.class, rule.title, !config.rule_disabled(rule), event_handler);
        }

        for (const rule of config.float) {
            if (rule.disabled) continue;

            main_page.add_rule(rule.class, rule.title, () =>
                event_handler({ tag: 'remove-exception', wmclass: rule.class, wmtitle: rule.title }),
            );
        }

        nav.add(main_page);
        nav.add(exceptions_page);

        const window = new Adw.ApplicationWindow({
            application,
            title: TITLE,
            modal: true,
            default_width: 550,
            default_height: 700,
            content: nav,
        });

        window.present();
    });

    return application.run(null);
}

main();
