import type { Ext } from './extension.js';

import Clutter from 'gi://Clutter';
import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import St from 'gi://St';

import {
    PopupBaseMenuItem,
    PopupMenuItem,
    PopupSwitchMenuItem,
    PopupSeparatorMenuItem,
} from 'resource:///org/gnome/shell/ui/popupMenu.js';
import { Button } from 'resource:///org/gnome/shell/ui/panelMenu.js';
import GLib from 'gi://GLib';
import { get_current_path } from './paths.js';
// import * as Settings from './settings.js';

export class Indicator {
    button: any;
    appearances: any;

    toggle_tiled: any;
    toggle_active: any;
    border_radius: any;

    entry_gaps: any;

    constructor(ext: Ext) {
        this.button = new Button(0.0, _('Oh My Shell Settings'));

        const path = get_current_path();
        ext.button = this.button;
        ext.button_gio_icon_auto_on = Gio.icon_new_for_string(`${path}/icons/pop-shell-auto-on-symbolic.svg`);
        ext.button_gio_icon_auto_off = Gio.icon_new_for_string(`${path}/icons/pop-shell-auto-off-symbolic.svg`);

        let button_icon_auto_on = new St.Icon({
            gicon: ext.button_gio_icon_auto_on,
            style_class: 'system-status-icon',
        });
        let button_icon_auto_off = new St.Icon({
            gicon: ext.button_gio_icon_auto_off,
            style_class: 'system-status-icon',
        });

        if (ext.settings.tile_by_default()) {
            this.button.icon = button_icon_auto_on;
        } else {
            this.button.icon = button_icon_auto_off;
        }

        this.button.add_child(this.button.icon);

        let bm = this.button.menu;

        this.toggle_tiled = tiled(ext);

        this.toggle_active = toggle(_('Show Active Hint'), ext.settings.active_hint(), (toggle) => {
            ext.settings.set_active_hint(toggle.state);
        });

        this.entry_gaps = number_entry(_('Gaps'), ext.settings.gap_inner(), (value) => {
            ext.settings.set_gap_inner(value);
            ext.settings.set_gap_outer(value);
        });

        this.border_radius = number_entry(
            _('Active Border Radius'),
            {
                value: ext.settings.active_hint_border_radius(),
                min: 0,
                max: 30,
            },
            (value) => {
                ext.settings.set_active_hint_border_radius(value);
            },
        );

        bm.addMenuItem(this.toggle_tiled);
        bm.addMenuItem(floating_window_exceptions(ext, bm));

        bm.addMenuItem(menu_separator(''));
        bm.addMenuItem(shortcuts(bm));
        bm.addMenuItem(settings_button(ext, bm));
        bm.addMenuItem(menu_separator(''));

        bm.addMenuItem(this.toggle_active);
        bm.addMenuItem(this.border_radius);

        // CSS Selector
        bm.addMenuItem(color_selector(ext, bm));

        bm.addMenuItem(this.entry_gaps);

    }

    destroy() {
        this.button.destroy();
    }
}

function menu_separator(text: any): any {
    return new PopupSeparatorMenuItem(text);
}

/** A plain row of the panel menu, built like the exception row so all rows share one edge. */
function menu_row(label: string, activate: () => void): any {
    let item = new PopupBaseMenuItem();
    let text = new St.Label({ text: label });
    text.set_x_expand(true);
    item.add_child(text);
    item.connect('activate', activate);

    return item;
}

function settings_button(ext: Ext, menu: any): any {
    return menu_row(_('Preferences'), () => {
        menu.close();
        ext.extension?.openPreferences();
    });
}

function floating_window_exceptions(ext: Ext, menu: any): any {
    let label = new St.Label({ text: 'Floating Window Exceptions' });
    label.set_x_expand(true);

    let icon = new St.Icon({ icon_name: 'go-next-symbolic', icon_size: 16 });

    let widget = new St.BoxLayout();
    widget.add_child(label);
    widget.add_child(icon);
    widget.set_x_expand(true);

    let base = new PopupBaseMenuItem();
    base.add_child(widget);
    base.connect('activate', () => {
        ext.exception_dialog();

        GLib.timeout_add(GLib.PRIORITY_LOW, 300, () => {
            menu.close();
            return false;
        });
    });

    return base;
}

function shortcuts(menu: any): any {
    return menu_row(_('Keyboard Shortcuts'), () => {
        menu.close();
        const path = get_current_path() + '/shortcuts/main.js';
        GLib.spawn_command_line_async(`gjs --module ${path}`);
    });
}

function clamp(input: number, min = 0, max = 128): number {
    return Math.min(Math.max(min, input), max);
}

function number_entry(
    label: string,
    valueOrOptions: number | { value: number; min: number; max: number },
    callback: (a: number) => void,
): any {
    let value = valueOrOptions,
        min: number,
        max: number;
    if (typeof valueOrOptions !== 'number') ({ value, min, max } = valueOrOptions);

    const entry = new St.Entry({
        text: String(value),
        input_purpose: Clutter.InputContentPurpose.NUMBER,
        x_align: Clutter.ActorAlign.CENTER,
        x_expand: false,
    });

    entry.set_style('width: 5em');

    const text = entry.clutter_text;
    text.set_max_length(2);

    const keys = new Clutter.KeyController();
    keys.connect('key-release', () => {
        const symbol = keys.get_key()[1];

        const number: number | null =
            symbol === Gdk.KEY_Return
                ? parse_number(text.text)
                : symbol === Gdk.KEY_Left
                ? clamp(parse_number(text.text) - 1, min, max)
                : symbol === Gdk.KEY_Right
                ? clamp(parse_number(text.text) + 1, min, max)
                : null;

        if (number !== null) {
            text.set_text(String(number));
        }
    });
    entry.add_action(keys);

    const create_icon = (icon_name: string) => {
        return new St.Icon({ icon_name, icon_size: 16 });
    };

    entry.set_primary_icon(create_icon('value-decrease'));
    entry.connect('primary-icon-clicked', () => {
        text.set_text(String(clamp(parseInt(text.get_text()) - 1, min, max)));
    });

    entry.set_secondary_icon(create_icon('value-increase'));
    entry.connect('secondary-icon-clicked', () => {
        text.set_text(String(clamp(parseInt(text.get_text()) + 1, min, max)));
    });

    text.connect('text-changed', () => {
        const input: string = text.get_text();
        let parsed = parseInt(input);

        if (isNaN(parsed)) {
            text.set_text(input.substr(0, input.length - 1));
            parsed = 0;
        }

        callback(parsed);
    });

    const item = new PopupMenuItem(label, { activate: false });
    item.label.get_clutter_text().set_x_expand(true);
    item.label.set_y_align(Clutter.ActorAlign.CENTER);
    item.add_child(entry);

    return item;
}

function parse_number(text: string): number {
    let number = parseInt(text, 10);
    if (isNaN(number)) {
        number = 0;
    }

    return number;
}

function toggle(desc: string, active: boolean, connect: (toggle: any, state: boolean) => void): any {
    let toggle = new PopupSwitchMenuItem(desc, active);

    toggle.label.set_y_align(Clutter.ActorAlign.CENTER);

    toggle.connect('toggled', (_: any, state: boolean) => {
        connect(toggle, state);
        return true;
    });

    return toggle;
}

function tiled(ext: Ext): any {
    let t = toggle(_('Tile Windows'), null != ext.auto_tiler, (_, shouldTile) => {
        if (shouldTile) {
            ext.auto_tile_on();
        } else {
            ext.auto_tile_off();
        }
    });
    return t;
}

function color_selector(ext: Ext, menu: any) {
    let color_selector_item = new PopupMenuItem('Active Hint Color');
    let color_button = new St.Button();
    let settings = ext.settings;
    let selected_color = settings.hint_color_rgba();

    // TODO, find a way to expand the button text, :)
    color_button.label = '           '; // blank for now
    color_button.set_style(`background-color: ${selected_color}; border: 2px solid lightgray; border-radius: 2px`);

    settings.ext.connect('changed', (_source: Gio.Settings, key: string) => {
        if (key === 'hint-color-rgba') {
            let color_value = settings.hint_color_rgba();
            color_button.set_style(`background-color: ${color_value}; border: 2px solid lightgray; border-radius: 2px`);
        }
    });

    color_button.set_x_align(Clutter.ActorAlign.END);
    color_button.set_x_expand(false);

    color_selector_item.label.get_clutter_text().set_x_expand(true);
    color_selector_item.label.set_y_align(Clutter.ActorAlign.CENTER);

    color_selector_item.add_child(color_button);
    color_selector_item.connect('activate', () => {
        menu.close();
        const path = get_current_path() + '/color_dialog/main.js';
        GLib.spawn_command_line_async(`gjs --module ${path}`);
    });

    return color_selector_item;
}
