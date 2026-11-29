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

/** All bindings of one action, joined, empty when the action has none. */
export function format_bindings(values: string[], accel_name: (raw: string) => string): string {
    return values.map((raw) => pretty_accel(accel_name(raw))).join(' or ');
}
