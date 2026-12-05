// The iReal Pro chart written from an analysis, and laid out: on made-up bars and chords.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { madeTimeline, type MadeBar, type MadeChord } from '../../testing/timeline';
import { pieceOf } from '../piece';
import { chordPieces, irealBass, kindLines, rowsOf, writtenBars, type Cell, type WrittenBar } from './ireal';

const written = (bars: MadeBar[], chords: MadeChord[], sections: Parameters<typeof madeTimeline>[2] = []) => writtenBars(pieceOf(madeTimeline(bars, chords, sections)));
const cells = (bar: WrittenBar) => bar.cells.map((c: Cell) => (c === null ? '.' : c === 'slash' ? '/' : c.name));
const four = (n: number): MadeBar[] => Array.from({ length: n }, () => ({ meter: '4/4', beats: 4 }));

describe('the cells of a bar', () => {
    it('are one a beat, each chord in the cell of its beat', () => {
        const [bar] = written(four(1), [{ name: 'C', bar: 0, beat: 1 }, { name: 'F', bar: 0, beat: 3 }]);
        assert.deepEqual(cells(bar!), ['C', '.', 'F', '.']);
    });

    it('count the dotted beats of 6/8, 9/8 and 12/8, and every beat of 3/4 and 5/4', () => {
        const bars = written([{ meter: '6/8', beats: 2 }, { meter: '9/8', beats: 3 }, { meter: '12/8', beats: 4 }, { meter: '3/4', beats: 3 }, { meter: '5/4', beats: 5 }],
            [{ name: 'C', bar: 0, beat: 2 }, { name: 'D', bar: 1, beat: 3 }, { name: 'E', bar: 2, beat: 4 }, { name: 'F', bar: 3, beat: 2 }, { name: 'G', bar: 4, beat: 5 }]);
        assert.deepEqual(bars.map(cells), [['.', 'C'], ['/', '/', 'D'], ['/', '/', '/', 'E'], ['/', 'F', '.'], ['/', '/', '/', '/', 'G']]);
    });

    it('of a meter of uneven beats are its notes, each beat on the first of its group', () => {
        const [bar] = written([{ meter: '2+2+3/8', beats: 3 }], [{ name: 'Am', bar: 0, beat: 1 }, { name: 'G', bar: 0, beat: 2 }, { name: 'F', bar: 0, beat: 3 }]);
        assert.deepEqual(cells(bar!), ['Am', '.', 'G', '.', 'F', '.', '.']);
    });

    it('write a chord held from the bar before as slashes up to the first chord, and name it in a bar it holds whole', () => {
        const bars = written(four(3), [{ name: 'C', bar: 0, beat: 1 }, { name: 'G', bar: 1, beat: 3 }]);
        assert.deepEqual(bars.map(cells), [['C', '.', '.', '.'], ['/', '/', 'G', '.'], ['G', '.', '.', '.']]);
        assert.equal((bars[2]!.cells[0] as { held: boolean }).held, true);
    });

    it('give a chord later in a beat the next cell, where it is free', () => {
        const [bar] = written(four(1), [{ name: 'C', bar: 0, beat: 1 }, { name: 'Dm', bar: 0, beat: 1, at: [1, 2] }, { name: 'G', bar: 0, beat: 3 }]);
        assert.deepEqual(cells(bar!), ['C', 'Dm', 'G', '.']);
    });

    it('write a chord late in a bar\'s last beat in the next bar\'s first cell, when that bar begins holding it', () => {
        const bars = written(four(2), [{ name: 'C', bar: 0, beat: 1 }, { name: 'F', bar: 0, beat: 4 }, { name: 'G', bar: 0, beat: 4, at: [1, 2] }, { name: 'Am', bar: 1, beat: 3 }]);
        assert.deepEqual(bars.map(cells), [['C', '.', '.', 'F'], ['G', '.', 'Am', '.']]);
        assert.deepEqual(bars[0]!.left, []);
    });

    it('say a chord that finds no cell over its bar', () => {
        const [bar] = written(four(1), [{ name: 'C', bar: 0, beat: 1 }, { name: 'D', bar: 0, beat: 1, at: [1, 3] }, { name: 'E', bar: 0, beat: 1, at: [2, 3] }, { name: 'F', bar: 0, beat: 2 }]);
        assert.deepEqual(cells(bar!), ['C', 'F', '.', '.']);
        assert.deepEqual(bar!.left.map(e => e.name), ['D', 'E']);
    });

    it('write N.C. and a stop as they are', () => {
        const [bar] = written(four(1), [{ name: 'C', bar: 0, beat: 1 }, { name: null, kind: 'stop', bar: 0, beat: 2 }, { name: null, kind: 'noChord', bar: 0, beat: 3 }]);
        assert.deepEqual(cells(bar!), ['C', '‖', 'N.C.', '.']);
    });

    it('name the chord where a part begins, though it goes on from the bar before', () => {
        const bars = written(four(2), [{ name: 'C', bar: 0, beat: 1 }], [{ from: 0, to: 1, name: 'Intro', label: 'intro' }, { from: 1, to: 2, name: 'Verse' }]);
        assert.deepEqual(bars.map(cells), [['C', '.', '.', '.'], ['C', '.', '.', '.']]);
        assert.deepEqual(bars.map(b => [b.part, b.start]), [[0, true], [1, true]]);
    });
});

describe('the meter', () => {
    it('is written at the first bar and where it changes, as iReal Pro writes it', () => {
        const bars = written([{ meter: '4/4', beats: 4 }, { meter: '4/4', beats: 4 }, { meter: '3/4', beats: 3 }, { meter: '2+2+3/8', beats: 3 }],
            [{ name: 'C', bar: 0, beat: 1 }]);
        assert.deepEqual(bars.map(b => b.meter), [{ top: '4', bottom: '4' }, null, { top: '3', bottom: '4' }, { top: '7', bottom: '8' }]);
    });

    it("iReal Pro has not is not written: the bar is in the meter before it, its cells that meter's", () => {
        const bars = written([{ meter: '12/8', beats: 4 }, { meter: '2+3+2+3/8', beats: 4 }, { meter: '3/8', beats: 1 }, { meter: 'free', beats: 3 }, { meter: '3/4', beats: 3 }],
            [{ name: 'C', bar: 0, beat: 1 }]);
        assert.deepEqual(bars.map(b => b.meter), [{ top: '12', bottom: '8' }, null, null, null, { top: '3', bottom: '4' }]);
        assert.deepEqual(bars.map(b => b.cells.length), [4, 4, 4, 4, 3]);
    });

    it("none of which the chart has yet is iReal Pro's own 4/4, not written", () => {
        const bars = written([{ meter: 'free', beats: 6 }, { meter: '4/4', beats: 4 }], [{ name: 'C', bar: 0, beat: 1 }]);
        assert.deepEqual(bars.map(b => [b.meter, b.cells.length]), [[null, 4], [{ top: '4', bottom: '4' }, 4]]);
    });
});

describe('a fermata', () => {
    it('stands over the chord sounding at its beat', () => {
        const [bar] = written([{ meter: '4/4', beats: 4, fermatas: [2, 3] }], [{ name: 'C', bar: 0, beat: 1 }, { name: 'F', bar: 0, beat: 3 }]);
        assert.deepEqual(bar!.cells.map(c => (c && c !== 'slash' ? c.fermata : null)), [true, null, true, null]);
        assert.equal(bar!.fermata, false);
    });

    it('stands over the bar where the chord sounding is held from the bar before', () => {
        const bars = written([{ meter: '4/4', beats: 4 }, { meter: '4/4', beats: 4, fermatas: [1] }], [{ name: 'C', bar: 0, beat: 1 }, { name: 'G', bar: 1, beat: 3 }]);
        assert.equal(bars[1]!.fermata, true);
    });
});

describe('the rows', () => {
    it('are sixteen cells, a bar four at least, a part beginning a row and its last row filled with blank places', () => {
        const bars = written([...four(5), { meter: '2+2+3/8', beats: 3 }, { meter: '2/4', beats: 2 }, ...four(2)], [{ name: 'C', bar: 0, beat: 1 }],
            [{ from: 0, to: 5, name: 'Verse' }, { from: 5, to: 9, name: 'Chorus', label: 'chorus' }]);
        const rows = rowsOf(bars);
        assert.deepEqual(rows.map(r => [r.bars.map(b => b.bar.index), r.widths]), [
            [[0, 1, 2, 3], [4, 4, 4, 4]],
            [[4], [4, 4, 4, 4]],
            [[5, 6, 7], [7, 4, 4]],
            [[8], [4, 4, 4, 4]],
        ]);
    });
});

describe('a chord\'s name taken apart', () => {
    it('is its root, its kind and its bass, its small signs kept', () => {
        assert.deepEqual(chordPieces('Cm<sub>7</sub><sup>b5</sup>/G'), { root: 'C', kind: 'm<sub>7</sub><sup>b5</sup>', bass: '/G' });
        assert.deepEqual(chordPieces('F#m<sub>7</sub>/C#'), { root: 'F#', kind: 'm<sub>7</sub>', bass: '/C#' });
        assert.deepEqual(chordPieces('Bb'), { root: 'Bb', kind: '', bass: null });
        assert.deepEqual(chordPieces('C<sub>6</sub><sub>9</sub>'), { root: 'C', kind: '<sub>69</sub>', bass: null });
    });

    it('has its kind on two lines where it is parted best', () => {
        assert.deepEqual(kindLines('M<sub>7</sub>add<sup>#11</sup>'), ['M<sub>7</sub>add', '<sup>#11</sup>']);
        assert.deepEqual(kindLines('sus4add9'), ['sus4', 'add9']);
        assert.deepEqual(kindLines('<sub>7</sub><sup>b9</sup><sup>b13</sup>'), ['<sub>7</sub><sup>b9</sup>', '<sup>b13</sup>']);
        assert.deepEqual(kindLines('m<sub>7</sub>'), ['m<sub>7</sub>']);
    });

    it('marks a bass iReal Pro does not write', () => {
        assert.equal(irealBass('/Bb'), true);
        assert.equal(irealBass('/Cb'), false);
        assert.equal(irealBass('/F##'), false);
    });
});
