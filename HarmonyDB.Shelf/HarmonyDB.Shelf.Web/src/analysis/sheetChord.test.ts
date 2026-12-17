// A chord of an analysis's sheet finds the chord sounding in the time line at its place: on made-up bars and chords.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SheetPlace } from '../lib/representations/index';
import { madeTimeline } from '../testing/timeline';
import { timelineChordAt } from './sheetChord';

const timeline = madeTimeline([{ meter: '4/4', beats: 4 }, { meter: '4/4', beats: 4 }, { meter: '3/4', beats: 3 }], [
    { name: 'C', bar: 0, beat: 1, pitches: [48, 52, 55] },
    { name: 'Dm7', bar: 0, beat: 1, at: [1, 2], pitches: [50, 53, 57, 60] },
    { name: 'G7/F', bar: 1, beat: 3, pitches: [41, 55, 59, 62] },
    { name: null, kind: 'noChord', bar: 2, beat: 2 },
]);
const name = (place: SheetPlace) => timelineChordAt(timeline, place)?.symbol.name;

describe('a sheet chord\'s chord in the time line', () => {
    it('is the one beginning at its place: the sheet\'s bar one more, the same beat, the same fraction (none is 0)', () => {
        assert.equal(name(new SheetPlace(1, 1)), 'C');
        assert.equal(name(new SheetPlace(1, 1, '1/2')), 'Dm7');
        assert.equal(name(new SheetPlace(1, 1, '2/4')), 'Dm7');
        assert.deepEqual(timelineChordAt(timeline, new SheetPlace(2, 3))?.pitches, [41, 55, 59, 62]);
    });

    it('is else the one still sounding there, begun before it', () => {
        assert.equal(name(new SheetPlace(1, 1, '1/3')), 'C');
        assert.equal(name(new SheetPlace(1, 3)), 'Dm7');
        assert.equal(name(new SheetPlace(2, 1)), 'Dm7');
        assert.equal(name(new SheetPlace(2, 3, '3/4')), 'G7/F');
        assert.equal(name(new SheetPlace(3, 1)), 'G7/F');
        assert.equal(timelineChordAt(timeline, new SheetPlace(3, 3))?.symbol.kind, 'noChord');
    });

    it('is none before the first chord, past the time line\'s bars, or where the place is not one', () => {
        const late = madeTimeline([{ meter: '4/4', beats: 4 }], [{ name: 'C', bar: 0, beat: 2 }]);
        assert.equal(timelineChordAt(late, new SheetPlace(1, 1)), null);
        assert.equal(timelineChordAt(late, new SheetPlace(1, 2))?.symbol.name, 'C');
        assert.equal(timelineChordAt(timeline, new SheetPlace(4, 1)), null);
        assert.equal(timelineChordAt(timeline, new SheetPlace(3, 4)), null);
        assert.equal(timelineChordAt(timeline, new SheetPlace(0, 1)), null);
        assert.equal(timelineChordAt(timeline, new SheetPlace(1, 1, 'half')), null);
    });
});
