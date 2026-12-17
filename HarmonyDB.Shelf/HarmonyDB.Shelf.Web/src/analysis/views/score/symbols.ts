// How the Score view's chord symbols are read and written, taught to OSMD (opensheetmusicdisplay 2.3.1, pinned exactly:
// this leans on its inner reader, ChordSymbolReader.readChordSymbol and readPlacement, and on
// ChordSymbolContainer.calculateChordText, the one function that writes every symbol's text):
//
//   teachChordSymbols(osmd)          once: what follows, for every score read and engraved after it
//   writeDoubleSigns(osmd, rules)    for an engraver, before it loads a score: two or three sharps or flats in a chord
//                                    symbol written ##, bb, ###, bbb (OSMD writes x for two sharps, nothing for three)
//
// - A symbol is written as the score writes it. With a label (a `text` on its <kind>, even an empty one), it is its root,
//   the label, every <degree> not marked print-object="no" (added "(b9,#11)", altered "(alt b5)", taken away
//   "(omit 3)"), and its bass: <kind text="7">dominant</kind> with a printed added b9 is C7(b9), <kind text=""> its root
//   alone. Without a label, as OSMD writes its kind and degrees.
// - No chord: MusicXML writes it as a <harmony> of the kind "none", often without a root; OSMD's reader drops a symbol
//   without a root. It is read as OSMD keeps a symbol without a root — the kind "none", above the staff, or below it as
//   the score asks — and OSMD writes that kind "N.C.".

import type * as OSMD from 'opensheetmusicdisplay';

type Osmd = typeof OSMD;
type ChordSymbol = OSMD.ChordSymbolContainer;

/** OSMD's view of a MusicXML element, as its reader is given it (its IXmlElement). */
export interface XmlElement {
    readonly value: string;
    element(name: string): XmlElement | undefined;
    elements(name: string): XmlElement[];
    attribute(name: string): { value: string } | null | undefined;
}

/** What of OSMD's inner reader and symbols is used here (protected, or private in its typings). */
interface Reader {
    readChordSymbol(harmony: XmlElement, sheet: { Rules: unknown }, key: unknown): ChordSymbol | undefined;
    readPlacement(harmony: XmlElement): unknown;
}
interface Symbols {
    calculateChordText(symbol: ChordSymbol, by: number, key: unknown): string;
}
interface Signed { getTextForAccidental(accidental: OSMD.AccidentalEnum): string }

// a degree's alteration in a label's degrees
const SIGNS: Record<number, string> = { [-2]: 'bb', [-1]: 'b', 0: '', 1: '#', 2: '##' };

/** The degrees a chord symbol prints after its label: "(b9,#11)" added, "(alt b5)" altered, "(omit 3)" taken away. */
function printedDegrees(harmony: XmlElement): string {
    const groups: Record<string, string[]> = { add: [], alter: [], subtract: [] };
    for (const degree of harmony.elements('degree')) {
        if (degree.attribute('print-object')?.value === 'no') continue;
        const value = degree.element('degree-value')?.value.trim(), type = degree.element('degree-type')?.value.trim();
        const alter = Math.round(Number(degree.element('degree-alter')?.value || 0));
        if (value && type && groups[type] && SIGNS[alter] !== undefined) groups[type].push(SIGNS[alter] + value);
    }
    return (groups.add!.length ? `(${groups.add!.join(',')})` : '') + (groups.alter!.length ? `(alt ${groups.alter!.join(',')})` : '')
        + (groups.subtract!.length ? `(omit ${groups.subtract!.join(',')})` : '');
}

// what each symbol read with a label is written with after its root: the label and its printed degrees
const labels = new WeakMap<ChordSymbol, string>();

export function teachChordSymbols(osmd: Osmd): void {
    const reader = osmd.ChordSymbolReader as unknown as Reader;
    const read = reader.readChordSymbol;
    reader.readChordSymbol = function (harmony, sheet, key) {
        const kind = harmony.element('kind');
        if (!kind || kind.value.trim() !== 'none') {
            const symbol = read.call(this, harmony, sheet, key), label = kind?.attribute('text');
            if (symbol?.RootPitch && label) labels.set(symbol, label.value.trim() + printedDegrees(harmony));
            return symbol;
        }
        const below = harmony.attribute('placement')?.value === 'below';
        return new osmd.ChordSymbolContainer(undefined as never, osmd.ChordSymbolEnum.none, undefined as never, [], sheet.Rules as never,
            (below ? reader.readPlacement(harmony) : undefined) as never);
    };

    const symbols = osmd.ChordSymbolContainer as unknown as Symbols;
    const write = symbols.calculateChordText;
    symbols.calculateChordText = function (symbol, by, key) {
        const label = labels.get(symbol);
        if (label === undefined) return write.call(this, symbol, by, key);
        // (its root and bass as OSMD writes them, with the engraver's signs)
        const note = (pitch: OSMD.Pitch) => osmd.Pitch.getNoteEnumString(pitch.FundamentalNote)
            + (pitch.Accidental === osmd.AccidentalEnum.NONE ? '' : (symbol as unknown as Signed).getTextForAccidental(pitch.Accidental));
        return note(symbol.RootPitch) + label + (symbol.BassPitch ? '/' + note(symbol.BassPitch) : '');
    };
}

export function writeDoubleSigns(osmd: Osmd, rules: OSMD.EngravingRules): void {
    const signs = osmd.AccidentalEnum;
    rules.ChordAccidentalTexts.setValue(signs.DOUBLESHARP, '##');
    rules.ChordAccidentalTexts.setValue(signs.DOUBLEFLAT, 'bb');
    rules.ChordAccidentalTexts.setValue(signs.TRIPLESHARP, '###');
    rules.ChordAccidentalTexts.setValue(signs.TRIPLEFLAT, 'bbb');
}
