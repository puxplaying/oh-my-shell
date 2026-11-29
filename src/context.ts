import Clutter from 'gi://Clutter';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

/** Attaches a right-click menu to an actor. `request` fills the menu when it is opened. */
export function addMenu(
    widget: Clutter.Actor,
    request: (menu: PopupMenu.PopupMenu) => void,
): PopupMenu.PopupMenu {
    const menu = new PopupMenu.PopupMenu(widget, 0.0, St.Side.TOP);
    Main.uiGroup.add_child(menu.actor);
    menu.actor.hide();
    menu.actor.add_style_class_name('panel-menu');

    widget.connect('button-press-event', (_widget: Clutter.Actor, event: Clutter.ButtonEvent) => {
        if (event.get_button() === 3) {
            request(menu);
        }
    });

    return menu;
}

export function addContext(menu: PopupMenu.PopupMenu, name: string, activate: () => void) {
    appendMenuItem(menu, name).connect('activate', () => activate());
}

function appendMenuItem(menu: PopupMenu.PopupMenu, label: string) {
    const item = new PopupMenu.PopupMenuItem(label);
    menu.addMenuItem(item);
    return item;
}
