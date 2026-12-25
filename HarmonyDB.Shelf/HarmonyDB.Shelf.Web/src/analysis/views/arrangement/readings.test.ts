import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Schemas } from '../../../api/client';
import type { Timeline } from '../../../data/analysis';
import type { Arrangement } from './read';
import { sheetIn, timelineIn } from './readings';

const at = (bar: number, beat: number) => ({ bar, beat });
const chord = (bar: number, beat: number, name: string, notes: string[]) => ({ place: at(bar, beat), name, degree: null, notes, shapes: {} });
const capo = { id: 'capo2', name: 'Capo 2', instrument: 'guitar', tuning: [], capo: 2, capoChanges: [], transpose: 0, shapes: {} };
const arrangement = {
    end: 4, bars: [{ beats: [0, 0.5, 1, 1.5], keys: [], tempos: [], fermatas: [] }, { beats: [2, 2.5, 3, 3.5], keys: [], tempos: [], fermatas: [] }],
    tempoChanges: [], silences: [], sections: [], page: [],
    variants: [
        { id: 'full', name: 'Full', fingerings: [capo], chords: [chord(0, 1, 'F#m7', ['F#2']), chord(0, 3, 'E6', ['E2']), chord(1, 1, 'Bm', ['B2'])] },
        { id: 'simple', name: 'Simpler', fingerings: [capo], chords: [chord(0, 1, 'F#m', ['F#2']), chord(1, 1, 'Bm', ['B2']), chord(1, 3, 'E', ['E2'])] },
    ],
} as unknown as Arrangement;
const timeline = { duration: 4, sections: [], bars: [{ start: 0, end: 2, beats: [0, 0.5, 1, 1.5], timeSignature: '4/4', key: 'F#m', fermatas: [] }], chords: [] } as unknown as Timeline;

const text = (value: string) => ({ nodeText: { text: value } });
const written = (bar: number, beat: number, name: string) => ({ nodeChord: { place: { bar, beat }, children: [text(name)] } });
const root = { name: 'pre', children: [written(1, 1, 'F#m7'), text(' '), written(1, 3, 'E6'), text('   '), written(2, 1, 'Bm'), text('\n'), text('He deals the cards')] } as unknown as Schemas['NodeHtml'];
const said = (node: Schemas['NodeHtml']): string => node.children.map(one => one.nodeText?.text ?? one.nodeChord?.children[0]?.nodeText?.text ?? '').join('');

test('as it is written nothing is made anew', () => {
    const way = { variant: null, fingering: null };
    assert.equal(timelineIn(timeline, arrangement, way), timeline);
    assert.equal(sheetIn(root, arrangement, way), root);
});

test('a time line has the chords of the variant, each until the next', () => {
    const { chords } = timelineIn(timeline, arrangement, { variant: 'simple', fingering: null });
    assert.deepEqual(chords.map(one => [one.symbol.name, one.start, one.end]), [['F#m', 0, 2], ['Bm', 2, 3], ['E', 3, 4]]);
});

test('behind a capo the chords and the key are named as they are taken, and sound as they did', () => {
    const { bars, chords } = timelineIn(timeline, arrangement, { variant: 'simple', fingering: 'capo2' });
    assert.equal(bars[0]!.key, 'Em');
    assert.deepEqual(chords.map(one => one.symbol.name), ['Em', 'Am', 'D']);
    assert.deepEqual(chords[0]!.pitches, [42]);
});

test('in the text a chord keeps its column over the words, one the variant has not is gone, one it adds follows', () => {
    assert.equal(said(sheetIn(root, arrangement, { variant: 'simple', fingering: null })), 'F#m       Bm E\nHe deals the cards');
});
