/** What a key press inside the search entry should do. Pure logic, no shell API. */
export type KeyAction =
    | { kind: 'none' }
    | { kind: 'escape' }
    | { kind: 'complete' }
    | { kind: 'cycle'; direction: 'up' | 'down' }
    | { kind: 'activate'; index: number }
    | { kind: 'quit' }
    | { kind: 'copy' }
    | { kind: 'select' };

const KEY_UP = ['Up', 'ISO_Left_Tab'];
const KEY_DOWN = ['Down'];
const CTRL_UP = ['K', 'P'];
const CTRL_DOWN = ['J', 'N'];
const CTRL_ACTIVATE = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function key_action(key: string, ctrl: boolean, repeat: boolean, has_selection: boolean): KeyAction {
    const up = KEY_UP.includes(key) || (ctrl && CTRL_UP.includes(key));
    const down = KEY_DOWN.includes(key) || (ctrl && CTRL_DOWN.includes(key));

    if (repeat) {
        if (up) return { kind: 'cycle', direction: 'up' };
        if (down) return { kind: 'cycle', direction: 'down' };
        return { kind: 'none' };
    }

    if (key === 'Escape') return { kind: 'escape' };
    if (key === 'Tab') return { kind: 'complete' };

    if (up) return { kind: 'cycle', direction: 'up' };
    if (down) return { kind: 'cycle', direction: 'down' };

    if (ctrl) {
        const index = CTRL_ACTIVATE.indexOf(key);
        if (index !== -1) return { kind: 'activate', index };
        if (key === 'Q') return { kind: 'quit' };
        if (key === 'C' || key === 'Insert') {
            return has_selection ? { kind: 'none' } : { kind: 'copy' };
        }
    }

    if (key === 'Copy') return has_selection ? { kind: 'none' } : { kind: 'copy' };

    return { kind: 'select' };
}

/** Index of the next highlighted row, wrapping at both ends. */
export function cycle_index(active: number, count: number, direction: 'up' | 'down'): number {
    if (count === 0) return active;
    if (direction === 'up') return active > 0 ? active - 1 : count - 1;
    return active + 1 < count ? active + 1 : 0;
}
