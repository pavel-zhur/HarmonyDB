// The time line made of an arrangement: on three made-up bars.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { timelineOf } from './timeline';
import type { Arrangement } from './views/arrangement/read';

const at = (bar: number, beat: number) => ({ bar, beat });
const chord = (bar: number, beat: number, name: string, notes: string[]) => ({ place: at(bar, beat), name, degree: null, notes, shapes: {} });
const capo = { id: 'capo2', name: 'Capo 2', instrument: 'guitar', tuning: [], capo: 2, capoChanges: [], shapes: {} };
const arrangement = {
    end: 6, tempoChanges: [], page: [], silences: [{ kind: 'noChord', from: at(2, 1) }],
    sections: [{ place: at(0, 1), label: 'verse', name: 'Verse' }, { place: at(1, 1), label: 'chorus', name: 'Chorus' }],
    bars: [
        { beats: [0, 0.5, 1, 1.5], timeSignature: '4/4', keys: [{ beat: 1, key: 'F#m' }, { beat: 3, key: 'Bm' }], tempos: [{ beat: 1, bpm: 120 }], fermatas: [] },
        { beats: [2, 2.5, 3, 3.5], timeSignature: null, keys: [], tempos: [], fermatas: [4] },
        { beats: [4], timeSignature: 'free', keys: [], tempos: [], fermatas: [] },
    ],
    variants: [
        { id: 'full', name: 'Full', fingerings: [capo], chords: [chord(0, 1, 'F#m7', ['F#2']), chord(0, 3, 'E6', ['E2']), chord(1, 1, 'Bm', ['B2'])] },
        { id: 'simple', name: 'Simpler', fingerings: [capo], chords: [chord(0, 1, 'F#m', ['F#2']), chord(1, 3, 'E', ['E2'])] },
    ],
} as unknown as Arrangement;

test('a bar has what is in force in it: a key that comes inside a bar is the next bar\'s, a free bar has no tempo', () => {
    const { bars, duration } = timelineOf(arrangement, 6.5, { variant: null, fingering: null });
    assert.deepEqual(bars.map(bar => [bar.start, bar.end, bar.timeSignature, bar.key, bar.tempo?.bpm]), [[0, 2, '4/4', 'F#m', 120], [2, 4, '4/4', 'Bm', 120], [4, 6, 'free', 'Bm', undefined]]);
    assert.equal(duration, 6.5);
});

test('the chords are the variant\'s, each until the next or a silence; a part lasts until the next', () => {
    const { chords, sections } = timelineOf(arrangement, null, { variant: 'simple', fingering: null });
    assert.deepEqual(chords.map(one => [one.name, one.kind, one.start, one.end]), [['F#m', 'chord', 0, 3], ['E', 'chord', 3, 4], [null, 'noChord', 4, 6]]);
    assert.deepEqual(sections.map(one => [one.name, one.start, one.end]), [['Verse', 0, 2], ['Chorus', 2, 6]]);
});

test('behind a capo the chords and the keys are named as they are taken, and sound as they did', () => {
    const { bars, chords } = timelineOf(arrangement, null, { variant: 'simple', fingering: 'capo2' });
    assert.deepEqual([bars[0]!.key, ...chords.map(one => one.name)], ['Em', 'Em', 'D', null]);
    assert.deepEqual([chords[0]!.pitches, chords[0]!.writtenNotes], [[42], null]);
});
