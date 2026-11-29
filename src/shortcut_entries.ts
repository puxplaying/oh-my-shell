/** The shortcut list shown by the in-shell window; mirrors `keybindings/*.xml`. */
export interface ShortcutEntry {
    key: string;
    label: string;
}

export interface ShortcutGroup {
    title: string;
    entries: ShortcutEntry[];
}

export const SHORTCUT_GROUPS: ShortcutGroup[] = [
    {
        title: 'Tiling',
        entries: [
            { key: 'tile-orientation', label: 'Change window orientation' },
            { key: 'toggle-floating', label: 'Toggles a window between floating and tiling' },
            { key: 'toggle-tiling', label: 'Toggles auto-tiling' },
            { key: 'toggle-stacking', label: 'Toggle stacking mode inside management mode' },
            { key: 'toggle-stacking-global', label: 'Toggle stacking mode outside management mode' },
        ],
    },
    {
        title: 'Navigate windows',
        entries: [
            { key: 'focus-down', label: 'Switch focus to window down' },
            { key: 'focus-left', label: 'Switch focus to window left' },
            { key: 'focus-right', label: 'Switch focus to window right' },
            { key: 'focus-up', label: 'Switch focus to window up' },
        ],
    },
    {
        title: 'Move, resize, and swap windows',
        entries: [
            { key: 'tile-accept', label: 'Apply changes' },
            { key: 'tile-enter', label: 'Adjustment mode' },
            { key: 'tile-move-down', label: 'Move window down' },
            { key: 'tile-move-left', label: 'Move window left' },
            { key: 'tile-move-right', label: 'Move window right' },
            { key: 'tile-move-up', label: 'Move window up' },
            { key: 'tile-move-down-global', label: 'Move window down outside management mode' },
            { key: 'tile-move-left-global', label: 'Move window left outside management mode' },
            { key: 'tile-move-right-global', label: 'Move window right outside management mode' },
            { key: 'tile-move-up-global', label: 'Move window up outside management mode' },
            { key: 'pop-workspace-down', label: 'Move window to lower workspace' },
            { key: 'pop-workspace-up', label: 'Move window to upper workspace' },
            { key: 'pop-monitor-down', label: 'Move window to lower monitor' },
            { key: 'pop-monitor-left', label: 'Move window to leftward monitor' },
            { key: 'pop-monitor-right', label: 'Move window to rightward monitor' },
            { key: 'pop-monitor-up', label: 'Move window to upper monitor' },
            { key: 'tile-reject', label: 'Cancel changes' },
            { key: 'tile-resize-left', label: 'Resize window smaller' },
            { key: 'tile-resize-right', label: 'Resize window larger' },
            { key: 'tile-resize-up', label: 'Resize window shorter' },
            { key: 'tile-resize-down', label: 'Resize window taller' },
            { key: 'tile-swap-down', label: 'Swap window down' },
            { key: 'tile-swap-left', label: 'Swap window left' },
            { key: 'tile-swap-right', label: 'Swap window right' },
            { key: 'tile-swap-up', label: 'Swap window up' },
            { key: 'management-orientation', label: 'Change current window orientation' },
        ],
    },
];
