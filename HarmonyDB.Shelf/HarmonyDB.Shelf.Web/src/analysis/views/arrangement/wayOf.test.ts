// Which way of an arrangement has its capo on a fret.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Arrangement } from './read';
import { asWritten, behindCapo } from './wayOf';

const way = (id: string, capo: number, capoChanges: object[] = []) => ({ id, capo, capoChanges });
const arrangement = { variants: [
    { id: 'full', fingerings: [way('open', 0), way('moving', 2, [{ capo: 4 }]), way('capo2', 2)] },
    { id: 'simple', fingerings: [way('capo5', 5)] },
] } as unknown as Arrangement;

test('the way with its capo there, one that stays there first', () => {
    assert.deepEqual(behindCapo(arrangement, asWritten, 2), { variant: null, fingering: 'capo2' });
    assert.deepEqual(behindCapo(arrangement, { variant: 'simple', fingering: null }, 5), { variant: 'simple', fingering: 'capo5' });
});

test('none of the variant has it, or there is no capo', () => {
    assert.equal(behindCapo(arrangement, asWritten, 5), null);
    assert.equal(behindCapo(arrangement, asWritten, 0), null);
});
