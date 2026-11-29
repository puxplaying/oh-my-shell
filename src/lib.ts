import * as rectangle from './rectangle.js';

import type { Rectangle } from './rectangle.js';

import Clutter from 'gi://Clutter';
import Meta from 'gi://Meta';
import St from 'gi://St';

export function ok<T, X>(input: T | null, func: (a: T) => X | null): X | null {
    return input ? func(input) : null;
}

export function current_monitor(): Rectangle {
    return rectangle.Rectangle.from_meta(
        global.display.get_monitor_geometry(global.display.get_current_monitor()) as Rectangular,
    );
}

/** The rectangle under the pointer. */
export function cursor_rect(): Rectangle {
    const [x, y] = global.get_pointer();
    return new rectangle.Rectangle([x, y, 1, 1]);
}

/** The compositor actor of a window; mutter hands it out as a plain GObject. */
export function window_actor(meta: null | Meta.Window): Clutter.Actor | null {
    return meta ? (meta.get_compositor_private() as unknown as Clutter.Actor) : null;
}

export function is_keyboard_op(op: number): boolean {
    const window_flag_keyboard = Meta.GrabOp.KEYBOARD_MOVING & ~Meta.GrabOp.WINDOW_BASE;
    return (op & window_flag_keyboard) != 0;
}

export function is_resize_op(op: number): boolean {
    const window_dir_mask =
        (Meta.GrabOp.RESIZING_N | Meta.GrabOp.RESIZING_E | Meta.GrabOp.RESIZING_S | Meta.GrabOp.RESIZING_W) &
        ~Meta.GrabOp.WINDOW_BASE;
    return (
        (op & window_dir_mask) != 0 ||
        (op & Meta.GrabOp.KEYBOARD_RESIZING_UNKNOWN) == Meta.GrabOp.KEYBOARD_RESIZING_UNKNOWN
    );
}

export function is_move_op(op: number): boolean {
    return !is_resize_op(op);
}

export function round_increment(value: number, increment: number): number {
    return Math.round(value / increment) * increment;
}

export function separator(): St.BoxLayout {
    return new St.BoxLayout({ styleClass: 'pop-shell-separator', x_expand: true });
}
