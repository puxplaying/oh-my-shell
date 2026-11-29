import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { format_bindings, pretty_accel } from '../src/shortcut_format.ts';
import { SHORTCUT_GROUPS } from '../src/shortcut_entries.ts';

const XML_FILES = ['10-pop-shell-tile.xml', '10-pop-shell-navigate.xml', '10-pop-shell-move.xml'];

test('accelerator names become readable labels', () => {
    assert.equal(pretty_accel('<Control><Super>j'), 'Ctrl + Super + j');
    assert.equal(pretty_accel('<Super>slash'), 'Super + /');
    assert.equal(pretty_accel('<Super>Return'), 'Super + Return');
    assert.equal(pretty_accel('<Control><Super>KP_Down'), 'Ctrl + Super + Num Down');
    assert.equal(pretty_accel('<Primary><Super>KP_Down'), 'Primary + Super + Num Down');
    assert.equal(pretty_accel('<Alt>F4'), 'Alt + F4');
});

test('several bindings are joined, none is empty', () => {
    const identity = (raw: string) => raw;
    assert.equal(format_bindings(['<Super>a', '<Super>b'], identity), 'Super + a or Super + b');
    assert.equal(format_bindings([], identity), '');
});

test('the list covers every keybinding in the schema, once', () => {
    const xml = readFileSync(new URL('../schemas/org.gnome.shell.extensions.pop-shell.gschema.xml', import.meta.url), 'utf8');
    const bound = [...xml.matchAll(/<key type="as" name="([^"]+)">/g)].map((m) => m[1]);
    const listed = SHORTCUT_GROUPS.flatMap((g) => g.entries.map((e) => e.key));

    assert.deepEqual([...listed].sort(), [...bound].sort());
    assert.equal(new Set(listed).size, listed.length);
});

test('titles and labels match the keybinding files', () => {
    const expected = XML_FILES.map((file) => {
        const text = readFileSync(new URL(`../keybindings/${file}`, import.meta.url), 'utf8');
        return {
            title: text.match(/<KeyListEntries[^>]*name="([^"]+)">/)![1],
            entries: [...text.matchAll(/<KeyListEntry name="([^"]+)" description="([^"]+)"/g)].map(
                (m) => ({ key: m[1], label: m[2] }),
            ),
        };
    });

    assert.deepEqual(SHORTCUT_GROUPS, expected);
});
