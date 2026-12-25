// Tabs made of a score: on made-up parts of a few notes.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DOMParser } from 'linkedom';
import { BASS, GUITAR, taken } from './strings';
import { stringParts, tabbed, tabsFile, type Reading } from './tabs';

// (the page's own reader and writer of XML: here those of a DOM of its own)
Object.assign(globalThis, { DOMParser, XMLSerializer: class { serializeToString(doc: { toString(): string }) { return doc.toString(); } } });

const note = (pitch: string, more = '', chord = false, duration = 1) => {
    const [, step, sharp, octave] = /^([A-G])(#?)(\d)$/.exec(pitch)!;
    return `<note>${chord ? '<chord/>' : ''}<pitch><step>${step}</step>${sharp ? '<alter>1</alter>' : ''}<octave>${octave}</octave></pitch><duration>${duration}</duration><voice>1</voice>${more}</note>`;
};
const symbol = '<harmony><root><root-step>E</root-step></root><kind>minor</kind></harmony>';
const partwise = (parts: { program: number; bars: string[]; about?: string }[]) => `<score-partwise version="4.0"><part-list>${
    parts.map(({ program }, i) => `<score-part id="P${i}"><part-name>${i}</part-name><midi-instrument id="I${i}"><midi-program>${program}</midi-program></midi-instrument></score-part>`).join('')
}</part-list>${parts.map(({ bars, about = '' }, i) => `<part id="P${i}">${
    bars.map((bar, m) => `<measure number="${m + 1}">${m ? '' : `<attributes><divisions>1</divisions>${about}</attributes>`}${bar}</measure>`).join('')
}</part>`).join('')}</score-partwise>`;

const reading: Reading = { tone: 0, capo: null, notes: false, words: false, ways: [], times: null as unknown as Reading['times'] };
const guitar = { index: 0, kind: 'guitar' } as const;
/** The string and the fret of every note of the tab, as `string.fret`. */
const frets = (xml: string) => [...xml.matchAll(/<string>(\d+)<\/string><fret>(\d+)<\/fret>/g)].map(([, string, fret]) => `${string}.${fret}`);

describe('places on the neck', () => {
    const neck = { strings: GUITAR, capo: 0, stated: true };
    const strum = (pitches: number[]) => pitches.map(pitch => ({ at: 0, until: 1, pitch }));
    it('takes an open chord as it is always taken', () => {
        assert.deepEqual(taken(strum([48, 52, 55, 60, 64]), neck).places.map(one => one!.fret), [3, 2, 0, 1, 0]);
    });
    it('leaves out what is below the lowest string', () => {
        assert.deepEqual(taken(strum([30]), neck).places, [null]);
    });
    it('gives every string one note', () => {
        const strings = taken(strum([43, 47, 50, 55, 59, 67]), neck).places.map(one => one!.string);
        assert.equal(new Set(strings).size, 6);
    });
});

describe('tabs of a score', () => {
    it('finds the guitars and the basses', () => {
        const musicXml = partwise([{ program: 1, bars: [''] }, { program: 26, bars: [''] }, { program: 34, bars: [''] }]);
        assert.deepEqual(stringParts({ musicXml } as never), [{ index: 1, kind: 'guitar' }, { index: 2, kind: 'bass' }]);
    });
    it('takes a note as the score says', () => {
        const told = '<notations><technical><string>3</string><fret>9</fret></technical></notations>';
        const made = tabbed(partwise([{ program: 26, bars: [note('E4', told)] }]), guitar, reading);
        assert.deepEqual(frets(made.xml), ['3.9']);
        assert.equal(made.told, true);
    });
    it('counts the frets from the capo and keeps the tuning the score states', () => {
        const tuning = ['D2', 'A2', 'D3', 'G3', 'B3', 'E4'].map((open, i) => `<staff-tuning line="${i + 1}"><tuning-step>${open[0]}</tuning-step><tuning-octave>${open[1]}</tuning-octave></staff-tuning>`).join('');
        const made = tabbed(partwise([{ program: 26, about: `<staff-details>${tuning}<capo>2</capo></staff-details>`, bars: [note('E2')] }]), guitar, reading);
        assert.deepEqual([made.neck.capo, made.neck.strings[0], frets(made.xml)], [2, 38, ['6.0']]);
    });
    it('puts the capo where it is asked to be', () => {
        const made = tabbed(partwise([{ program: 26, bars: [note('A2')] }]), guitar, { ...reading, capo: 5 });
        assert.deepEqual([made.neck.capo, frets(made.xml)], [5, ['6.0']]);
    });
    it('puts no capo on a bass in a higher key', () => {
        assert.equal(tabbed(partwise([{ program: 34, bars: [note('A1')] }]), { index: 0, kind: 'bass' }, { ...reading, tone: 2 }).neck.capo, 0);
    });
    it('lowers the tuning for a note below it', () => {
        assert.equal(tabbed(partwise([{ program: 26, bars: [note('D2')] }]), guitar, reading).neck.strings[0], 38);
    });
    it('writes no number for a note held on by a tie', () => {
        const made = tabbed(partwise([{ program: 26, bars: [note('E4', '<tie type="start"/>') + note('E4', '<tie type="stop"/>')] }]), guitar, reading);
        assert.equal(made.xml.match(/print-object="no"/g)?.length, 1);
    });
    it('keeps the time of a chord whose first note is out of reach', () => {
        const made = tabbed(partwise([{ program: 34, bars: [note('C0') + note('E1', '', true)] }]), { index: 0, kind: 'bass' }, reading);
        assert.equal(made.lost, 1);
        assert.equal(made.xml.includes('<chord'), false);
        assert.equal(made.neck.strings.length >= BASS.length, true);
    });
    it('writes the chords of a part not shown once, over what is shown', () => {
        const xml = partwise([{ program: 1, bars: [symbol + note('E5')] }, { program: 26, bars: [note('E3')] }]);
        for (const notes of [false, true]) assert.equal(tabbed(xml, { index: 1, kind: 'guitar' }, { ...reading, notes }).xml.match(/<harmony/g)?.length, 1);
    });
});

describe('the file for other programs', () => {
    const xml = partwise([
        { program: 1, bars: [symbol + note('C5', '', false, 4)] },
        { program: 26, bars: [note('E4', '<tie type="start"/>', false, 2) + note('E4', '<tie type="stop"/>', false, 2)], about: '<key><fifths>1</fifths></key><clef><sign>G</sign></clef><transpose><chromatic>0</chromatic><octave-change>-1</octave-change></transpose>' },
        { program: 34, bars: [note('E2', '', false, 4)] },
    ]);
    const file = tabsFile(xml, stringParts({ musicXml: xml } as Parameters<typeof stringParts>[0]), () => reading);
    it('has every guitar and bass, and no other part', () => {
        assert.deepEqual([...file.matchAll(/<part id="(P\d)"/g)].map(one => one[1]), ['P1', 'P2']);
        assert.equal(file.match(/<sign>TAB<\/sign>/g)!.length, 2);
        assert.doesNotMatch(file, /<sign>G<\/sign>/);
    });
    it('keeps the key and how the part sounds, in their order', () => {
        assert.match(file, /<key>.*<clef>.*<staff-details>.*<\/staff-details><transpose>/);
    });
    it('says of a held note, too, where it is', () => {
        assert.equal(frets(file).length, 3);
        assert.doesNotMatch(file, /print-object|parentheses/);
    });
    it('has the chords over its first part', () => {
        assert.match(file, /<part id="P1">.*<harmony>/);
    });
});
