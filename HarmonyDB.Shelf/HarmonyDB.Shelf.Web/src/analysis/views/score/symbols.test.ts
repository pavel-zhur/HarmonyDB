// How a chord symbol of a score is written: made-up <harmony> elements, read and written by OSMD as the Score view
// teaches it.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { DOMParser, Node } from 'linkedom';
import type * as OSMD from 'opensheetmusicdisplay';
import { teachChordSymbols, writeDoubleSigns, type XmlElement } from './symbols';

// (OSMD's reader reads elements through the page's DOM: here a DOM of its own)
Object.assign(globalThis, { Node });
const osmd = createRequire(import.meta.url)('opensheetmusicdisplay') as typeof OSMD;
teachChordSymbols(osmd);
const rules = new osmd.EngravingRules();
writeDoubleSigns(osmd, rules);

const reader = osmd.ChordSymbolReader as unknown as {
    readChordSymbol(harmony: XmlElement, sheet: unknown, key: unknown): OSMD.ChordSymbolContainer | undefined;
};
const sheet = { Rules: rules, SheetErrors: { pushMeasureError() {} } };

/** The text a <harmony> written as `xml` is drawn with. */
function written(xml: string): string {
    const harmony = new DOMParser().parseFromString(xml, 'text/xml').documentElement as unknown as Element;
    const symbol = reader.readChordSymbol(new osmd.IXmlElement(harmony) as unknown as XmlElement, sheet, undefined);
    assert.ok(symbol, 'read');
    return osmd.ChordSymbolContainer.calculateChordText(symbol, 0, undefined as never);
}

const root = (step: string, alter = 0) => `<root><root-step>${step}</root-step>${alter ? `<root-alter>${alter}</root-alter>` : ''}</root>`;
const bass = (step: string, alter = 0) => `<bass><bass-step>${step}</bass-step>${alter ? `<bass-alter>${alter}</bass-alter>` : ''}</bass>`;
const degree = (value: number, alter: number, type: string, printed = true) =>
    `<degree${printed ? '' : ' print-object="no"'}><degree-value>${value}</degree-value><degree-alter>${alter}</degree-alter><degree-type>${type}</degree-type></degree>`;
const harmony = (...parts: string[]) => `<harmony>${parts.join('')}</harmony>`;

describe('a chord symbol with a label', () => {
    it('is its root and the label, whatever its kind', () => {
        assert.equal(written(harmony(root('C'), '<kind text="maj7">major-seventh</kind>')), 'Cmaj7');
        assert.equal(written(harmony(root('A'), '<kind text="m(add9)">minor</kind>', degree(9, 0, 'add', false))), 'Am(add9)');
        assert.equal(written(harmony(root('G'), '<kind text="7(b13)">dominant</kind>', degree(13, -1, 'add', false))), 'G7(b13)');
        assert.equal(written(harmony(root('E', -1), '<kind text="M7">major-seventh</kind>')), 'EbM7');
    });

    it('then the degrees it prints', () => {
        assert.equal(written(harmony(root('C'), '<kind text="7">dominant</kind>', degree(9, -1, 'add'))), 'C7(b9)');
        assert.equal(written(harmony(root('C'), '<kind text="7">dominant</kind>', degree(9, -1, 'add'), degree(11, 1, 'add'))), 'C7(b9,#11)');
        assert.equal(written(harmony(root('C'), '<kind text="7">dominant</kind>', degree(5, -1, 'alter'))), 'C7(alt b5)');
        assert.equal(written(harmony(root('C'), '<kind text="7">dominant</kind>', degree(3, 0, 'subtract'))), 'C7(omit 3)');
        assert.equal(written(harmony(root('C'), '<kind text="7">dominant</kind>', degree(9, 1, 'add'), degree(5, -1, 'alter'), degree(3, 0, 'subtract'))),
            'C7(#9)(alt b5)(omit 3)');
    });

    it('does not print a degree marked not printed', () => {
        assert.equal(written(harmony(root('C'), '<kind text="7b9">dominant</kind>', degree(9, -1, 'add', false))), 'C7b9');
        assert.equal(written(harmony(root('C'), '<kind text="7">dominant</kind>', degree(9, -1, 'add', false), degree(13, 0, 'add'))), 'C7(13)');
    });

    it('then its bass', () => {
        assert.equal(written(harmony(root('C'), '<kind text="7">dominant</kind>', degree(9, -1, 'add'), bass('B', -1))), 'C7(b9)/Bb');
        assert.equal(written(harmony(root('F', 1), '<kind text="m7">minor-seventh</kind>', bass('E'))), 'F#m7/E');
    });

    it('may be empty: the root alone, with its degrees and bass', () => {
        assert.equal(written(harmony(root('D'), '<kind text="">major</kind>')), 'D');
        assert.equal(written(harmony(root('D'), '<kind text="">major</kind>', degree(9, 0, 'add'), bass('F', 1))), 'D(9)/F#');
    });
});

describe('a chord symbol without a label', () => {
    it('is written as the engraver writes its kind and degrees', () => {
        assert.equal(written(harmony(root('C'), '<kind>major-seventh</kind>')), 'Cmaj7');
        assert.equal(written(harmony(root('C'), '<kind>minor-seventh</kind>', bass('G'))), 'Cm7/G');
        assert.equal(written(harmony(root('C'), '<kind>dominant</kind>', degree(9, -1, 'add'))), 'C7(b9)');
    });
});

describe('two or three sharps or flats', () => {
    it('are written ## and bb, ### and bbb, with a label or without', () => {
        assert.equal(written(harmony(root('F', 2), '<kind text="7">dominant</kind>')), 'F##7');
        assert.equal(written(harmony(root('F', 2), '<kind>dominant</kind>')), 'F##7');
        assert.equal(written(harmony(root('B', -2), '<kind text="">major</kind>', bass('D', 2))), 'Bbb/D##');
        assert.equal(written(harmony(root('E', 3), '<kind text="m">minor</kind>', bass('G', -3))), 'E###m/Gbbb');
    });
});

describe('no chord', () => {
    it('is N.C., with a root or without, with a label or without', () => {
        assert.equal(written(harmony('<kind>none</kind>')), 'N.C.');
        assert.equal(written(harmony(root('C'), '<kind text="N.C.">none</kind>')), 'N.C.');
    });
});
