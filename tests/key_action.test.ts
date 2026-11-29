import assert from 'node:assert/strict';
import test from 'node:test';

import { cycle_index, key_action } from '../src/key_action.ts';

test('arrows and vim keys cycle the selection', () => {
    assert.deepEqual(key_action('Up', false, false, false), { kind: 'cycle', direction: 'up' });
    assert.deepEqual(key_action('Down', false, false, false), { kind: 'cycle', direction: 'down' });
    // the entry uppercases the key value before this decision runs
    assert.deepEqual(key_action('K', true, false, false), { kind: 'cycle', direction: 'up' });
    assert.deepEqual(key_action('J', true, false, false), { kind: 'cycle', direction: 'down' });
    assert.deepEqual(key_action('P', true, false, false), { kind: 'cycle', direction: 'up' });
    assert.deepEqual(key_action('N', true, false, false), { kind: 'cycle', direction: 'down' });
    assert.deepEqual(key_action('ISO_Left_Tab', false, false, false), { kind: 'cycle', direction: 'up' });
});

test('plain keys keep the highlighted row', () => {
    assert.deepEqual(key_action('a', false, false, false), { kind: 'select' });
    assert.deepEqual(key_action('Y', true, false, false), { kind: 'select' });
});

test('escape closes and tab completes', () => {
    assert.deepEqual(key_action('Escape', false, false, false), { kind: 'escape' });
    assert.deepEqual(key_action('Tab', false, false, false), { kind: 'complete' });
});

test('ctrl+digit activates a row, ctrl+q quits it', () => {
    assert.deepEqual(key_action('1', true, false, false), { kind: 'activate', index: 0 });
    assert.deepEqual(key_action('9', true, false, false), { kind: 'activate', index: 8 });
    assert.deepEqual(key_action('Q', true, false, false), { kind: 'quit' });
});

test('copy only fires when nothing is selected', () => {
    assert.deepEqual(key_action('Copy', false, false, false), { kind: 'copy' });
    assert.deepEqual(key_action('Copy', false, false, true), { kind: 'none' });
    assert.deepEqual(key_action('C', true, false, false), { kind: 'copy' });
    assert.deepEqual(key_action('Insert', true, false, true), { kind: 'none' });
});

test('a repeated key only cycles', () => {
    assert.deepEqual(key_action('Down', false, true, false), { kind: 'cycle', direction: 'down' });
    assert.deepEqual(key_action('x', false, true, false), { kind: 'none' });
    assert.deepEqual(key_action('Escape', false, true, false), { kind: 'none' });
});

test('cycling wraps at both ends', () => {
    assert.equal(cycle_index(0, 3, 'up'), 2);
    assert.equal(cycle_index(2, 3, 'down'), 0);
    assert.equal(cycle_index(1, 3, 'up'), 0);
    assert.equal(cycle_index(1, 3, 'down'), 2);
    assert.equal(cycle_index(0, 0, 'down'), 0);
});
