/** Turns GTK accelerator strings into the labels the shortcut window shows. */
const MODIFIER_NAMES: Record<string, string> = {
    Control: 'Ctrl',
    Super: 'Super',
    Shift: 'Shift',
    Alt: 'Alt',
    Meta: 'Meta',
};

const KEY_NAMES: Record<string, string> = {
    slash: '/',
    comma: ',',
    period: '.',
    space: 'Space',
    Escape: 'Esc',
    Return: 'Return',
};

/** "<Control><Super>j" -> "Ctrl + Super + j"; keypad keys get a "Num" prefix. */
export function pretty_accel(canonical: string): string {
    const mods = [...canonical.matchAll(/<([^>]+)>/g)].map((m) => MODIFIER_NAMES[m[1]] ?? m[1]);
    const key = canonical.replaceAll(/<[^>]*>/g, '').trim();

    if (key.startsWith('KP_')) return [...mods, `Num ${key.slice(3)}`].join(' + ');

    return [...mods, KEY_NAMES[key] ?? key].join(' + ');
}

/** One readable label per binding, in the order the settings list them. */
export function format_binding_list(values: string[], accel_name: (raw: string) => string): string[] {
    return values.map((raw) => pretty_accel(accel_name(raw)));
}

/** All bindings of one action in one line, empty when the action has none. */
export function format_bindings(values: string[], accel_name: (raw: string) => string): string {
    return group_bindings(values, accel_name);
}

/**
 * One line for an action: bindings that share their modifiers collapse to
 * "Ctrl + Super: Down, Num Down, j", different modifier sets are separated by " | ".
 */
export function group_bindings(values: string[], accel_name: (raw: string) => string): string {
    const groups: Array<{ mods: string; keys: string[] }> = [];

    for (const text of format_binding_list(values, accel_name)) {
        const parts = text.split(' + ');
        const key = parts[parts.length - 1];
        const mods = parts.slice(0, -1).join(' + ');

        const existing = groups.find((group) => group.mods === mods);
        if (existing) existing.keys.push(key);
        else groups.push({ mods, keys: [key] });
    }

    return groups
        .map((group) => {
            if (group.keys.length === 1) return group.mods ? `${group.mods} + ${group.keys[0]}` : group.keys[0];
            return group.mods ? `${group.mods}: ${group.keys.join(', ')}` : group.keys.join(', ');
        })
        .join(' | ');
}
