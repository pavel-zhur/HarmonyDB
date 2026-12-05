// Where a chord symbol written with an offset stands in the score: on made-up measures and symbols.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { offsetPlace, placeOf, placeSymbols, stopsOf, wideEnough } from './places';

describe('a symbol\'s measure', () => {
    it('is the one its time falls in, past either bar line', () => {
        const lengths = [4, 3, 4];
        assert.deepEqual(offsetPlace(lengths, 0, 1, 2), { measure: 0, at: 3 });
        assert.deepEqual(offsetPlace(lengths, 0, 3, 2), { measure: 1, at: 1 });
        assert.deepEqual(offsetPlace(lengths, 0, 3, 5), { measure: 2, at: 1 });
        assert.deepEqual(offsetPlace(lengths, 1, 0, -1), { measure: 0, at: 3 });
        assert.deepEqual(offsetPlace(lengths, 2, 3, 2), { measure: 2, at: 5 });
    });
});

describe('the stops of a measure', () => {
    it('are where the first note of any staff at a moment is; a whole measure\'s rest is none', () => {
        const stops = stopsOf([
            [{ at: 0, x: 3, sounds: true, wholeRest: false }, { at: 0.5, x: 20, sounds: true, wholeRest: false }, { at: 0.25, x: 9, sounds: false, wholeRest: false }],
            [{ at: 0, x: 15, sounds: true, wholeRest: true }, { at: 0.5, x: 18, sounds: true, wholeRest: false }],
        ], 1, 2, 40);
        assert.deepEqual(stops, [{ at: 0, x: 3 }, { at: 0.5, x: 18 }, { at: 1, x: 40 }]);
    });

    it('begin after the signatures where nothing begins at the measure\'s start', () => {
        assert.deepEqual(stopsOf([[{ at: 0.5, x: 20, sounds: true, wholeRest: false }]], 1, 6, 40), [{ at: 0, x: 6 }, { at: 0.5, x: 20 }, { at: 1, x: 40 }]);
    });

    it('place a moment between the two around it, in proportion to time; over a note held alone, from it to the end', () => {
        const stops = [{ at: 0, x: 4 }, { at: 0.5, x: 20 }, { at: 1, x: 40 }];
        assert.equal(placeOf(stops, 0.25), 12);
        assert.equal(placeOf(stops, 0.75), 30);
        assert.equal(placeOf([{ at: 0, x: 4 }, { at: 1, x: 44 }], 0.5), 24);
    });
});

describe('a measure with lone symbols', () => {
    it('is wide enough for each to end inside it and to begin after the symbol before it', () => {
        assert.equal(wideEnough(20, [{ at: 0, width: 5, lone: false }], 1), 20);
        assert.equal(wideEnough(20, [{ at: 0.75, width: 10, lone: true }], 1), 40);
        assert.equal(wideEnough(20, [{ at: 0, width: 8, lone: false }, { at: 0.25, width: 2, lone: true }], 1), 36);
    });

    it('places a lone one at its time, never over the symbol before it; one on a note stays', () => {
        const stops = [{ at: 0, x: 0 }, { at: 1, x: 40 }];
        assert.deepEqual(placeSymbols([{ width: 6, lone: false, x: 2 }, { width: 4, lone: true, moment: 0.5 }], stops, 1), [2, 20]);
        assert.deepEqual(placeSymbols([{ width: 12, lone: false, x: 2 }, { width: 4, lone: true, moment: 0.25 }], stops, 1), [2, 15]);
    });
});
