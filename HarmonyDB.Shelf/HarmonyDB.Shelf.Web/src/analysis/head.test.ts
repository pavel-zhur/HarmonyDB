import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { beatIn, shareIn, timeIn } from './head';

describe('the line in the bar that sounds', () => {
    it('goes evenly within each beat, however long the beat is', () => {
        assert.equal(beatIn([10, 11, 13], 14, 10), 0);
        assert.equal(beatIn([10, 11, 13], 14, 12), 1.5);
        assert.equal(beatIn([10, 11, 13], 14, 13.5), 2.5);
        assert.equal(beatIn([10, 11, 13], 14, 20), 3);
    });

    it('goes by the written lengths of uneven beats', () => {
        assert.equal(shareIn([0, 2, 4], 7, 4, '2+2+3/8'), 4 / 7);
        assert.equal(shareIn([0, 2, 4], 7, 5.5, '2+2+3/8'), 5.5 / 7);
        assert.equal(shareIn([0, 1, 2, 3], 4, 3, '4/4'), 0.75);
    });

    it('is found by its share of the bar as it was', () => {
        for (const [beats, end, meter] of [[[10, 11, 13], 14, '3/4'], [[0, 2, 4], 7, '2+2+3/8']] as const) {
            for (const time of [beats[0], beats[1], beats[1] + 0.7, beats[2] + 0.5]) assert.ok(Math.abs(timeIn(beats, end, shareIn(beats, end, time, meter), meter) - time) < 1e-9);
        }
        assert.equal(timeIn([0, 2, 4], 7, 4 / 7, '2+2+3/8'), 4);
    });
});
