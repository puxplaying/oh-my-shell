import * as Lib from './lib.js';
import { cycle_index, key_action } from './key_action.js';
import * as rect from './rectangle.js';

import type { JsonIPC } from './launcher_service.js';

import GLib from 'gi://GLib';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import Pango from 'gi://Pango';
import Shell from 'gi://Shell';
import St from 'gi://St';
import Gdk from 'gi://Gdk';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ModalDialog } from 'resource:///org/gnome/shell/ui/modalDialog.js';
import { Overview } from 'resource:///org/gnome/shell/ui/overview.js';

const { overview, wm } = Main;

let overview_toggle: any = null;

/** Keeps a widget inside the visible band of a scrolled list. */
function scroll_into_view(scroller: St.ScrollView, widget: Clutter.Actor): void {
    const adjustment = scroller.get_vadjustment();
    if (!adjustment) return;

    const value = adjustment.get_value();
    const upper = adjustment.get_upper();
    const page_size = adjustment.get_page_size();

    let box = widget.get_allocation_box();
    let y1 = box.y1;
    let y2 = box.y2;

    let parent = widget.get_parent();
    while (parent && parent !== scroller) {
        box = parent.get_allocation_box();
        y1 += box.y1;
        y2 += box.y1;
        parent = parent.get_parent();
    }

    if (!parent) return;

    if (y1 < value) {
        adjustment.set_value(Math.max(0, y1));
    } else if (y2 > value + page_size) {
        adjustment.set_value(Math.min(upper, y2 - page_size));
    }
}

export class Search {
    dialog: ModalDialog = new ModalDialog({
        styleClass: 'pop-shell-search modal-dialog',
        destroyOnClose: false,
        shellReactive: true,
        shouldFadeIn: false,
        shouldFadeOut: false,
    });

    active_id: number;

    private entry: St.Entry;
    private list: St.Widget;
    private text: Clutter.Text;
    private widgets: Array<St.Widget>;
    private scroller: St.ScrollView;
    private children_to_abandon: any = null;
    private last_trigger: number = 0;

    /** Output of `Main.pushModal`; Input to `Main.popModal()` */
    private grab_handle: any = null;

    activate_id: (index: number) => void = () => {};
    cancel: () => void = () => {};
    complete: () => void = () => {};
    search: (search: string) => void = () => {};
    select: (id: number) => void = () => {};
    quit: (id: number) => void = () => {};
    copy: (id: number) => void = () => {};

    constructor() {
        this.active_id = 0;
        this.widgets = [];
        this.entry = new St.Entry({
            style_class: 'pop-shell-entry',
            can_focus: true,
            x_expand: true,
        });

        this.entry.set_hint_text("  Type to search apps, or type '?' for more options.");

        this.text = this.entry.get_clutter_text();
        this.text.set_use_markup(true);
        this.dialog.setInitialKeyFocus(this.text as unknown as St.Widget);

        let text_changed: null | number = null;

        this.text.connect('activate', () => this.activate_id(this.active_id));

        this.text.connect('text-changed', (entry: any) => {
            if (text_changed !== null) GLib.source_remove(text_changed);

            const text = (entry as Clutter.Text).get_text().trim();

            const update = () => {
                this.clear();
                this.search(text);
            };

            if (text.length === 0) {
                update();
                return;
            }

            text_changed = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 0, () => {
                text_changed = null;
                update();
                return false;
            });
        });

        const key_controller = new Clutter.KeyController();

        key_controller.connect('key-press', () => {
            const keyval = key_controller.get_key()[1];
            const key = Gdk.keyval_name(Gdk.keyval_to_upper(keyval)) ?? '';
            const ctrl = Boolean(key_controller.get_state()[1] & Clutter.ModifierType.CONTROL_MASK);
            const event = Clutter.get_current_event();
            const repeat = event !== null && event.get_flags() !== Clutter.EventFlags.NONE;

            const now = global.get_current_time();
            if (repeat) {
                // repeated keys are throttled so cycling does not run away
                if (now - this.last_trigger < 100) return;
            }
            this.last_trigger = now;

            const action = key_action(key, ctrl, repeat, Boolean(this.text.get_selection()));

            switch (action.kind) {
                case 'escape':
                    this.reset();
                    this.close();
                    this.cancel();
                    return;
                case 'complete':
                    this.complete();
                    return;
                case 'cycle':
                    this.active_id = cycle_index(this.active_id, this.widgets.length, action.direction);
                    break;
                case 'activate':
                    this.activate_id(action.index);
                    return;
                case 'quit':
                    this.quit(this.active_id);
                    return;
                case 'copy':
                    this.copy(this.active_id);
                    this.close();
                    this.cancel();
                    return;
                case 'none':
                    return;
                case 'select':
                    break;
            }

            this.select(this.active_id);
        });

        this.text.add_action(key_controller);

        this.list = new St.BoxLayout({
            styleClass: 'pop-shell-search-list',
            orientation: Clutter.Orientation.VERTICAL,
        });

        const scroller = new St.ScrollView();
        scroller.add_child(this.list);

        this.dialog.contentLayout.add_child(this.entry);
        this.dialog.contentLayout.add_child(scroller);

        this.scroller = scroller;

        // Ensure that the width is at least 640 pixels wide.
        this.dialog.contentLayout.width = Math.max(Lib.current_monitor().width / 4, 640);

        this.dialog.connect('event', (_actor: any, event: any) => {
            const { width, height } = this.dialog.dialogLayout._dialog;
            const { x, y } = this.dialog.dialogLayout;
            const area = new rect.Rectangle([x, y, width, height]);

            const close =
                this.dialog.visible &&
                event.type() == Clutter.EventType.BUTTON_PRESS &&
                !area.contains(Lib.cursor_rect());

            if (close) {
                this.reset();
                this.close();
                this.cancel();
            }

            return Clutter.EVENT_PROPAGATE;
        });

        (this.dialog as unknown as SignalSource).connect('closed', () => this.cancel());
    }

    cleanup() {
        if (this.children_to_abandon) {
            for (const child of this.children_to_abandon) {
                child.destroy();
            }
            this.children_to_abandon = null;
        }
    }

    clear() {
        this.children_to_abandon = (this.list as any).get_children();
        this.widgets = [];
        this.active_id = 0;
    }

    close() {
        try {
            if (this.grab_handle !== null) {
                Main.popModal(this.grab_handle);
                this.grab_handle = null;
            }
        } catch (error) {
            // global.logError(error);
        }

        this.reset();
        this.remove_injections();

        this.dialog.close();

        wm.allowKeybinding('overlay-key', Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW);
    }

    _open() {
        this.grab_handle = Main.pushModal(this.dialog.dialogLayout);
        this.dialog.open();

        wm.allowKeybinding('overlay-key', Shell.ActionMode.ALL);

        overview_toggle = Overview.prototype['toggle'];

        Overview.prototype['toggle'] = () => {
            if (this.dialog.is_visible()) {
                this.reset();
                this.close();
                this.cancel();
            } else {
                this.remove_injections();
                overview.toggle();
            }
        };
    }

    get_text(): string {
        return this.text.get_text();
    }

    icon_size() {
        return 34;
    }

    get list_max() {
        return 7;
    }

    reset() {
        this.clear();
        this.text.set_text('');
    }

    show() {
        this.dialog.show();
        this.clear();
        this.entry.grab_key_focus();
    }

    highlight_selected() {
        const widget = this.widgets[this.active_id];
        if (widget) {
            widget.add_style_pseudo_class('select');

            try {
                scroll_into_view(this.scroller, widget);
            } catch (_error) {}
        }
    }

    select_id(id: number) {
        this.unselect();
        this.active_id = id;
        this.highlight_selected();
    }

    unselect() {
        this.widgets[this.active_id]?.remove_style_pseudo_class('select');
    }

    append_search_option(option: SearchOption) {
        const id = this.widgets.length;

        if (id !== 0) {
            this.list.add_child(Lib.separator());
        }

        const { widget, shortcut } = option;

        if (id < 9) {
            (shortcut as any).set_text(`Ctrl + ${id + 1}`);
            (shortcut as any).show();
        } else {
            (shortcut as any).hide();
        }

        let initial_cursor = Lib.cursor_rect();

        widget.connect('clicked', () => this.activate_id(id));
        widget.connect('notify::hover', () => {
            const { x, y } = Lib.cursor_rect();
            if (x === initial_cursor.x && y === initial_cursor.y) return;
            this.select_id(id);
            this.select(id);
        });

        this.widgets.push(widget);
        this.list.add_child(widget);

        this.cleanup();

        this.list.show();

        (this.scroller as any).set_policy(St.PolicyType.NEVER, St.PolicyType.AUTOMATIC);

        if (id === 0) {
            GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
                this.highlight_selected();
                this.select(0);
                return false;
            });
        }
    }

    set_text(text: string) {
        this.text.set_text(text);
    }

    remove_injections() {
        if (overview_toggle !== null) {
            Overview.prototype['toggle'] = overview_toggle;
            overview_toggle = null;
        }
    }
}

export class SearchOption {
    title: string;
    description: null | string;
    exec: null | string;
    keywords: null | Array<string>;

    widget: St.Button;

    shortcut: St.Widget = new St.Label({
        text: '',
        y_align: Clutter.ActorAlign.CENTER,
        style: 'padding-left: 6px;padding-right: 6px',
    });

    constructor(
        title: string,
        description: null | string,
        category_icon: null | JsonIPC.IconSource,
        icon: null | JsonIPC.IconSource,
        icon_size: number,
        exec: null | string,
        keywords: null | Array<string>,
    ) {
        this.title = title;
        this.description = description;
        this.exec = exec;
        this.keywords = keywords;

        const layout = new St.BoxLayout({ x_expand: true });

        attach_icon(layout, category_icon, icon_size / 2);

        const label = new St.Label({ text: title });
        label.clutter_text.set_ellipsize(Pango.EllipsizeMode.END);

        attach_icon(layout, icon, icon_size);

        const info_box = new St.BoxLayout({
            y_align: Clutter.ActorAlign.CENTER,
            orientation: Clutter.Orientation.VERTICAL,
            x_expand: true,
        });
        info_box.add_child(label);

        if (description) {
            info_box.add_child(new St.Label({ text: description, style: 'font-size: small' }));
        }

        layout.add_child(info_box);
        layout.add_child(this.shortcut);

        this.widget = new St.Button({ style_class: 'pop-shell-search-element' });
        (this.widget as any).add_child(layout);
    }
}

function attach_icon(layout: any, icon: null | JsonIPC.IconSource, icon_size: number) {
    if (icon) {
        const generated = generate_icon(icon, icon_size);

        if (generated) {
            generated.set_y_align(Clutter.ActorAlign.CENTER);
            layout.add_child(generated);
        }
    }
}

function generate_icon(icon: JsonIPC.IconSource, icon_size: number): null | St.Widget {
    let app_icon = null;

    if ('Name' in icon) {
        const file = Gio.File.new_for_path(icon.Name);

        if (file.query_exists(null)) {
            app_icon = new St.Icon({
                gicon: Gio.icon_new_for_string(icon.Name),
                icon_size,
            });
        } else {
            app_icon = new St.Icon({
                icon_name: icon.Name,
                icon_size,
            });
        }
    } else if ('Mime' in icon) {
        app_icon = new St.Icon({
            gicon: Gio.content_type_get_icon(icon.Mime),
            icon_size,
        });
    }

    if (app_icon) {
        (app_icon as any).style_class = 'pop-shell-search-icon';
    }

    return app_icon;
}
