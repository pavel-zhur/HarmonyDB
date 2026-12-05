// A chord of an analysis's sheet finds its chord in the time line by its place: on made-up chords.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SheetPlace } from '../lib/representations/index';
import { madeTimeline } from '../testing/timeline';
import { timelineChordAt } from './sheetChord';

const chords = madeTimeline([{ meter: '4/4', beats: 4 }, { meter: '4/4', beats: 4 }], [
    { name: 'C', bar: 0, beat: 1, pitches: [48, 52, 55] },
    { name: 'Dm7', bar: 0, beat: 1, at: [1, 2], pitches: [50, 53, 57, 60] },
    { name: 'G7/F', bar: 1, beat: 3, pitches: [41, 55, 59, 62] },
]).chords;

describe('a sheet chord\'s chord in the time line', () => {
    it('is the one at its place: the sheet\'s bar one more, the same beat, the same fraction (none is 0)', () => {
        assert.equal(timelineChordAt(chords, new SheetPlace(1, 1))?.symbol.name, 'C');
        assert.equal(timelineChordAt(chords, new SheetPlace(1, 1, '1/2'))?.symbol.name, 'Dm7');
        assert.equal(timelineChordAt(chords, new SheetPlace(1, 1, '2/4'))?.symbol.name, 'Dm7');
        assert.deepEqual(timelineChordAt(chords, new SheetPlace(2, 3))?.pitches, [41, 55, 59, 62]);
    });

    it('is none where the time line has no chord at that place, or the place is not one', () => {
        assert.equal(timelineChordAt(chords, new SheetPlace(2, 1)), null);
        assert.equal(timelineChordAt(chords, new SheetPlace(1, 3)), null);
        assert.equal(timelineChordAt(chords, new SheetPlace(1, 1, 'half')), null);
    });
});
