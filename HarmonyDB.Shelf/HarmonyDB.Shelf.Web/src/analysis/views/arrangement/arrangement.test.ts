// An arrangement read, laid out as its page, and as the lead sheet's words and signs: on two made-up bars.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { madeTimeline } from '../../../testing/timeline';
import { pieceOf } from '../../piece';
import { layoutSheet } from '../lead/layout';
import { musicOf } from '../lead/music';
import { marksOf, syllablesOf } from '../lead/sung';
import { layoutPage } from './layout';
import { readPage, type Arrangement, type ChordItem, type Fingering, type Relation } from './read';

type Sung = [text: string, start: number, end: number, places?: [beat: number, relation: Relation][]];

const place = (n: number) => ({ bar: Math.floor(n / 4), beat: (n % 4) + 1, at: undefined });

/** Two bars of 4/4, a second a beat, one line: words of syllables, chords by their beats from 0. */
function made(words: Sung[][], chords: [number, string][], more: object = {}): Arrangement {
    return {
        end: 8,
        bars: [
            { beats: [0, 1, 2, 3], timeSignature: '4/4', keys: [{ beat: 1, at: null, key: 'C' }], tempos: [{ beat: 1, at: null, bpm: 60, beatUnit: { denominator: 4, dotted: false } }], fermatas: [] },
            { beats: [4, 5, 6, 7], timeSignature: null, keys: [], tempos: [], fermatas: [] },
        ],
        silences: [], tempoChanges: [], fadeOut: null, sections: [],
        variants: [{ id: 'full', name: 'Full', fingerings: [], chords: chords.map(([n, chord]) => ({ place: place(n), name: chord, degree: null, notes: ['C3'], unsure: null })) }],
        page: [{
            chords: { from: place(0), to: { bar: 2, beat: 1, at: null } },
            content: words.map(word => ({
                syllables: word.map(([text, start, end, places = []]) => ({ text, start, center: start, end, unsure: null, places: places.map(([n, relation]) => ({ place: place(n), relation })) })),
                wordless: false, secondVoice: false, style: [], unimportant: false,
            })),
        }],
        ...more,
    } as unknown as Arrangement;
}

const written = (item: { kind: string }) => (item.kind === 'chord' ? (item as ChordItem).name.length : 0);
const page = (arrangement: Arrangement) => layoutPage(readPage(arrangement, arrangement.variants[0]!, null), { columns: 100, span: written } as Parameters<typeof layoutPage>[1]);
const text = (value: unknown): string => JSON.stringify(value);

describe('an arrangement', () => {
    const word: Sung[][] = [[['лю', 0, 1, [[0, 'together']]], ['бовь', 1, 6, [[1, 'together']]]]];

    it('has every chord and every syllable of the line on its page', () => {
        const rows = text(page(made(word, [[0, 'Am'], [1, 'G']])));
        for (const one of ['"Am"', '"G"', 'лю', 'бовь']) assert.ok(rows.includes(one), one);
    });

    it('tells a key as it sounds where the capo moves, and the chords behind the capo', () => {
        const song = made([[['снег', 0, 1, [[0, 'together']]]], [['снег', 4, 5, [[4, 'together']]]]], [[0, 'Am'], [4, 'Bbm']]);
        song.bars[0]!.keys[0]!.key = 'Am';
        song.bars[1]!.keys.push({ beat: 1, key: 'Bbm' });
        song.page[0]!.content.splice(1, 0, { change: place(4), style: [], unimportant: false, wordless: false, secondVoice: false } as never);
        const fingering = { id: 'capo', name: 'Capo', capo: 0, capoChanges: [{ place: place(4), capo: 1 }], shapes: [] } as unknown as Fingering;
        const items = readPage(song, song.variants[0]!, fingering).flatMap(line => (line.kind === 'sung' ? line.pieces.flatMap(piece => (piece.kind === 'syllable' ? piece.places.flatMap(one => one.items) : [piece])) : []));
        const change = items.find(item => item.kind === 'change');
        assert.deepEqual(change?.kind === 'change' && [change.key, change.behind, change.capo], ['Bbm', 0, 1]);
        assert.deepEqual(items.flatMap(item => (item.kind === 'chord' ? [item.capo] : [])), [0, 1]);
    });

    it('says at its beginning where the capo is put on', () => {
        const song = made(word, [[0, 'Am'], [1, 'G']]), fingering = { id: 'capo2', name: 'Capo 2', capo: 2, capoChanges: [], shapes: [] } as unknown as Fingering;
        const changes = (page: Arrangement) => JSON.stringify(readPage(page, page.variants[0]!, fingering)).match(/"capo":2,"behind":2/g)?.length;
        assert.equal(changes(song), 1);
        const [line] = song.page;
        assert.equal(changes({ ...song, page: [{ content: [{ change: place(0), style: [], unimportant: true, wordless: false, secondVoice: false }] } as never, line!] }), 1);
    });

    it('gives the lead sheet its syllables: each with its chord\'s place, joined while the word goes on', () => {
        const [first, second] = syllablesOf(made(word, [[0, 'Am'], [1, 'G']]));
        assert.deepEqual([first!.text, first!.lead, first!.goesOn, first!.place], ['лю', 'л', true, { bar: 0, pos: 0 }]);
        assert.deepEqual([second!.text, second!.lead, second!.goesOn, second!.place], ['бовь', 'б', false, { bar: 0, pos: 1 }]);
    });

    it('has words sung while others are in a row below', () => {
        const [line] = made([[['one ', 0, 3]]], []).page, [other] = made([[['two ', 1, 2]]], []).page;
        assert.deepEqual(syllablesOf(made([], [], { page: [line, other] })).map(one => [one.text, one.row]), [['one', 0], ['two', 1]]);
    });

    it('says where it swings, slows down and fades out', () => {
        const base = made([], []), marks = marksOf({
            ...base, bars: [{ ...base.bars[0]!, swing: 'eighths' }, base.bars[1]!],
            tempoChanges: [{ kind: 'slowing', from: place(6), to: place(7) }], fadeOut: { from: place(4), to: { bar: 2, beat: 1 } },
        });
        assert.deepEqual(marks.swing, ['eighths', 'eighths']);
        assert.deepEqual(marks.begins, [{ bar: 1, pos: 0, kind: 'fade' }, { bar: 1, pos: 2, kind: 'slowing' }]);
    });
});

describe('the lead sheet of an arrangement', () => {
    const names = { chord: (name: string) => name, data: (name: string) => name, degree: () => '', key: (key: string) => key, transposed: false };
    const sheet = (arrangement: Arrangement, width: number) => layoutSheet(
        musicOf(pieceOf(madeTimeline([{ meter: '4/4', beats: 4 }, { meter: '4/4', beats: 4 }], [{ name: 'Am', bar: 0, beat: 1 }])), null, names, arrangement),
        { width, space: 8, measure: (t, px) => t.length * px / 2, writing: 'slashes', said: said => said });

    it('joins the syllables of a word by a hyphen and draws a line after one that is held', () => {
        const systems = sheet(made([[['лю', 0, 1], ['бовь', 1, 6]]], []), 2000).systems;
        assert.deepEqual(systems.flatMap(s => s.words.map(w => w.text)), ['лю', 'бовь']);
        assert.ok(systems.flatMap(s => s.hyphens).length >= 1);
        assert.equal(systems.flatMap(s => s.lines).length, 1);
    });

    it('has a bar full of words within the line, in their order, none on another', () => {
        // (nine words crowded into the first beats of a bar)
        const words = Array.from({ length: 9 }, (_, i): Sung[] => [[`word${i} `, i * 0.25, i * 0.25 + 0.2]]);
        const [system] = sheet(made(words, []), 640).systems;
        const placed = system!.words;
        assert.equal(placed.length, 9);
        assert.ok(system!.width <= 640 + 1e-6, `${system!.width}`);
        for (let i = 1; i < placed.length; i++) assert.ok(placed[i]!.x > placed[i - 1]!.x + 5 * 5, `${i}`);
    });
});
