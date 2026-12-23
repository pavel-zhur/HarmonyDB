import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NoteAlteration } from '../lib/common/HarmonyDB.Common/NoteAlteration';
import { moveOf, movedKey, nameAt, octaveOf, placeOf } from './moved';

const NATURAL: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

test('a key is named with the fewer signs, or with those asked for', () => {
    assert.equal(movedKey('G', 1, null), 'Ab');
    assert.equal(movedKey('G', 1, NoteAlteration.Sharp), 'Ab');          // G# would need eight sharps
    assert.equal(movedKey('C', 1, NoteAlteration.Sharp), 'C#');
    assert.equal(movedKey('C', 6, NoteAlteration.Flat), 'Gb');
    assert.equal(movedKey('F#m', -2, null), 'Em');
    assert.equal(movedKey('Em', 1, null), 'Fm');
    assert.equal(movedKey('Bb', 2, null), 'C');
});

test('every name moved sounds as many semitones away, in every key and by every step', () => {
    for (let signs = -7; signs <= 7; signs++) for (let semitones = -6; semitones <= 6; semitones++) for (const step of 'CDEFGAB') for (const alter of [-2, -1, 0, 1, 2]) {
        const move = moveOf(signs, semitones, null), name = nameAt(placeOf({ step, alter }) + move);
        assert.ok(Math.abs(signs + move) <= 7 && Math.abs(name.alter) <= 2);
        const midi = 60 + NATURAL[step]! + alter + semitones, octave = octaveOf(midi, name);
        assert.ok(Number.isInteger(octave), `${step}${alter} by ${semitones}`);
        assert.equal(12 * (octave + 1) + NATURAL[name.step]! + name.alter, midi);
    }
});
