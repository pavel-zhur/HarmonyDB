// The text with chords made of an arrangement: on two made-up bars.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RepresentationSettings } from '../../../lib/representations/index';
import type { Arrangement, Relation } from './read';
import { sheetOf } from './sheet';
import type { Way } from './wayOf';

const at = (bar: number, beat: number) => ({ bar, beat });
const chord = (bar: number, beat: number, name: string) => ({ place: at(bar, beat), name, degree: 'I / V', notes: ['C3'], shapes: {} });
type Sung = [text: string, start: number, places?: [bar: number, beat: number, relation: Relation][]];
const word = (...syllables: Sung[]) => ({ syllables: syllables.map(([text, start, places = []]) => ({ text, start, center: start, end: start + 0.4, places: places.map(([bar, beat, relation]) => ({ place: at(bar, beat), relation })) })), style: [] });
const said = (text: string, more: object = {}) => ({ text, style: [], unimportant: false, ...more });

const capo = { id: 'capo2', name: 'Capo 2', instrument: 'guitar', tuning: [], capo: 2, capoChanges: [], shapes: {} };
const made = (page: object[]) => ({
    end: 4, tempoChanges: [], silences: [{ kind: 'stop', from: at(1, 4) }], sections: [{ place: at(0, 1), label: 'verse', name: 'Verse' }], page,
    bars: [{ beats: [0, 0.5, 1, 1.5], timeSignature: '4/4', keys: [{ beat: 1, key: 'F#m' }], tempos: [{ beat: 1, bpm: 120 }], fermatas: [] }, { beats: [2, 2.5, 3, 3.5], keys: [], tempos: [], fermatas: [] }],
    variants: [
        { id: 'full', name: 'Full', fingerings: [capo], chords: [chord(0, 1, 'F#m7'), chord(0, 3, 'E6'), chord(1, 1, 'Bm')] },
        { id: 'simple', name: 'Simpler', fingerings: [capo], chords: [chord(0, 1, 'F#m'), chord(1, 1, 'Bm')] },
    ],
}) as unknown as Arrangement;
const written = { variant: null, fingering: null };
const text = (page: object[], way: Way = written) => sheetOf(made(page), way).asOneShelf(new RepresentationSettings()).trimEnd().split('\n');
const whole = { from: at(0, 1), to: at(2, 1) };

const line = { chords: whole, content: [word(['He ', 0, [[0, 1, 'together']]]), word(['deals ', 1, [[0, 3, 'together']]]), word(['cards', 2, [[1, 1, 'together']]])] };

test('a chord stands over its syllable\'s vowel; a word with no room for its chord moves right', () => {
    assert.deepEqual(text([line]), ['>F#m7 E6    Bm', 'He   deals cards']);
});

test('the chords are the variant\'s, named as they are taken', () => {
    assert.deepEqual(text([line], { variant: 'simple', fingering: 'capo2' }), ['>Em       Am', 'He deals cards']);
    assert.equal(sheetOf(made([line]), { variant: null, fingering: 'capo2' }).keys![0]!.tonic, 'E');
});

test('a chord does not stand over a consonant written as a vowel with a mark', () => {
    assert.deepEqual(text([{ chords: whole, content: [word(['йод ', 0, [[0, 1, 'together']]]), word(['ўсё', 1, [[1, 1, 'together']]])] }]), ['>F#m7 Bm', 'йод ўсё']);
});

test('a capo that moves is told where it moves', () => {
    const song = made([{ content: [{ change: at(0, 1), style: [] }] }, { content: [{ change: at(1, 1), style: [] }] }, line]);
    const moving = { ...song, variants: [{ ...song.variants[0]!, fingerings: [{ ...song.variants[0]!.fingerings[0]!, capoChanges: [{ place: at(1, 1), capo: 4 }] }] }] } as unknown as Arrangement;
    const told = sheetOf(moving, { variant: null, fingering: 'capo2' }, fret => `capo ${fret}`).asOneShelf(new RepresentationSettings());
    assert.deepEqual(told.match(/capo \d/g), ['capo 4']);
});

test('a chord of the same word goes after the one before it, and the word stays whole', () => {
    const [chords, words] = text([{ chords: whole, content: [word(['al', 0, [[0, 1, 'together']]], ['ways', 1, [[0, 3, 'together']]])] }]);
    assert.deepEqual([chords, words], ['>F#m7 E6', 'always']);
});

test('chords alone stand one after another, and words that are not under them apart', () => {
    assert.deepEqual(text([{ chords: whole, content: [] }, { content: [said('Slowly')] }]), ['>F#m7 E6 Bm X', '', 'Slowly']);
});

test('a heading with its words is bold, what is unimportant is left out', () => {
    assert.deepEqual(text([{ content: [{ section: 0, style: [] }, said(' (softly)'), said(' (guitar)', { unimportant: true })] }]), ['[Verse (softly)]']);
});

test('a change of the key, the meter, the tempo is a mark, and the chords have their places in the bars', () => {
    const html = sheetOf(made([{ content: [{ change: at(0, 1), style: [] }] }, line]), written).asHtml(new RepresentationSettings({}, { showDegrees: true }));
    assert.match(html, /sheet-mark/);
    assert.match(html, /data-time='2'/);
    assert.match(html, /I\/V/);
});
