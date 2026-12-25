// What the Score view has OSMD (opensheetmusicdisplay 2.3.1, pinned exactly: this leans on its inner methods) do beyond
// its own reading and engraving:
//
//   teachEngraver()               once, before a score is loaded: chord symbols read and written as the score writes
//                                 them, no chord (N.C.) among them (symbols.ts); a symbol at its own time spaced and
//                                 placed there; a slur that goes on over a line's end takes its side from notes
//   doubleSigns(osmd)             for an engraver, before it loads a score: two or three sharps or flats in a chord
//                                 symbol written ##, bb, ###, bbb (symbols.ts)
//   writeTabs(osmd)               for an engraver, before it loads a score with tabs: their rhythm written in them
//   freeTime(osmd, xml)           after loading: a free time (<senza-misura/>) drawn with no time signature
//   placeHarmonies(osmd, xml)     after loading: each chord symbol written with an <offset> moved to its own time;
//                                 → whether any is (the engraving is then to be made again: osmd.updateGraphic())
//
// - A chord symbol at a time where no note of its staff begins (a "lone" one, over a note held or a rest) is neither
//   spaced nor placed by OSMD at its time: it reckons its measure's width as if the symbol stood at the measure's start,
//   and spreads it across the measure from the first note to the end whatever the notes. Here the measure is made wide
//   enough for each such symbol at its time, and the symbol is placed at its time among the notes of its column, not
//   over the symbol before it (places.ts).
// - A slur written with no side, cut by a line's end: OSMD takes the side of each piece from the stems at the piece's first
//   and last places on the staff, and fails (the whole score is not drawn) when a lone symbol is there. Here it is given the
//   places with notes only.
// - A free time: OSMD's reader takes <senza-misura/> for 4/4 and draws it; the meter it makes there is kept, as the time
//   in force, and not drawn.

import * as OSMD from 'opensheetmusicdisplay';
import type { GraphicalMeasure, GraphicalStaffEntry, MusicSystem, OpenSheetMusicDisplay, SourceMeasure, SourceStaffEntry } from 'opensheetmusicdisplay';
import { offsetPlace, placeSymbols, stopsOf, wideEnough, type StaffPlace, type SymbolAt } from './places';
import { teachChordSymbols, writeDoubleSigns } from './symbols';

// ---- the MusicXML read for it --------------------------------------------------------------------------------

function childText(el: Element, name: string): string | null {
    for (const child of el.children) if (child.localName === name) return child.textContent?.trim() ?? '';
    return null;
}
const childrenNamed = (el: Element, name: string) => [...el.children].filter(c => c.localName === name);
const numberOr = (value: string | null, otherwise: number) => {
    const n = Number(value);
    return value !== null && Number.isFinite(n) ? n : otherwise;
};

/** Each part's measures, in the order written: part id → its measure elements (a timewise score read partwise). */
function measuresByPart(root: Element): Map<string, Element[]> {
    const byPart = new Map<string, Element[]>();
    if (root.localName === 'score-partwise') {
        for (const part of childrenNamed(root, 'part')) byPart.set(part.getAttribute('id') ?? '', childrenNamed(part, 'measure'));
    } else {
        for (const measure of childrenNamed(root, 'measure')) {
            for (const part of childrenNamed(measure, 'part')) {
                const id = part.getAttribute('id') ?? '';
                byPart.set(id, [...byPart.get(id) ?? [], part]);
            }
        }
    }
    return byPart;
}

const rootOf = (xml: string) => new DOMParser().parseFromString(xml, 'application/xml').documentElement;

/** Where the score writes a free time (<time><senza-misura/></time>): part id → the indices of those measures. */
export function freeMeasures(xml: string): Map<string, number[]> {
    const free = new Map<string, number[]>();
    for (const [id, measures] of measuresByPart(rootOf(xml))) {
        const at = measures.flatMap((measure, index) => (childrenNamed(measure, 'attributes').some(a => childrenNamed(a, 'time').some(t => childrenNamed(t, 'senza-misura').length)) ? [index] : []));
        if (at.length) free.set(id, at);
    }
    return free;
}

/**
 * The chord symbols written with an <offset>: { part, measure (its index), staff (from 1), written (where it is written,
 * quarters from the measure's start), offset (quarters from there), order (among the symbols written at that place on its
 * staff, from 0) }.
 */
export function harmonyOffsets(xml: string): { part: string; measure: number; staff: number; written: number; offset: number; order: number }[] {
    const found: ReturnType<typeof harmonyOffsets> = [];
    for (const [id, measures] of measuresByPart(rootOf(xml))) {
        let divisions = 1;
        measures.forEach((measure, index) => {
            let cursor = 0;
            const written = new Map<string, number>();
            for (const el of measure.children) {
                const name = el.localName;
                if (name === 'attributes') divisions = numberOr(childText(el, 'divisions'), divisions);
                else if (name === 'backup') cursor -= numberOr(childText(el, 'duration'), 0);
                else if (name === 'forward') cursor += numberOr(childText(el, 'duration'), 0);
                else if (name === 'note' && !childrenNamed(el, 'chord').length && !childrenNamed(el, 'grace').length) cursor += numberOr(childText(el, 'duration'), 0);
                else if (name === 'harmony') {
                    const staff = numberOr(childText(el, 'staff'), 1), place = `${staff} ${cursor}`, order = written.get(place) ?? 0;
                    written.set(place, order + 1);
                    const offset = numberOr(childText(el, 'offset'), 0);
                    if (offset) found.push({ part: id, measure: index, staff, written: cursor / divisions, offset: offset / divisions, order });
                }
            }
        });
    }
    return found;
}

// ---- after loading ---------------------------------------------------------------------------------------------

export function freeTime(osmd: OpenSheetMusicDisplay, xml: string): void {
    const free = freeMeasures(xml), sheet = osmd.Sheet;
    for (const part of sheet.Instruments) {
        for (const index of free.get(part.IdString) ?? []) {
            for (const staff of part.Staves) {
                const entry = sheet.SourceMeasures[index]?.FirstInstructionsStaffEntries[sheet.Staves.indexOf(staff)];
                const meter = entry?.Instructions.find(x => x instanceof OSMD.RhythmInstruction);
                if (meter) meter.PrintObject = false;
            }
        }
    }
}

export function placeHarmonies(osmd: OpenSheetMusicDisplay, xml: string): boolean {
    const sheet = osmd.Sheet, measures = sheet.SourceMeasures;
    const at = (quarters: number) => new OSMD.Fraction(Math.round(quarters * 960), 3840);
    const lengths = measures.map(m => m.Duration.RealValue * 4);
    const moves: { source: SourceMeasure; index: number; entry: SourceStaffEntry; symbol: SourceStaffEntry['ChordContainers'][number]; target: SourceMeasure; to: number }[] = [];
    for (const { part, measure, staff, written, offset, order } of harmonyOffsets(xml)) {
        const instrument = sheet.Instruments.find(i => i.IdString === part), source = measures[measure];
        const line = instrument?.Staves[staff - 1];
        if (!line || !source) continue;
        const index = sheet.Staves.indexOf(line), from = at(written);
        const container = source.VerticalSourceStaffEntryContainers.find(c => c.Timestamp.Equals(from));
        const entry = container?.StaffEntries[index], symbol = entry?.ChordContainers[order];
        if (!entry || !symbol) continue;
        const target = offsetPlace(lengths, measure, written, offset);
        moves.push({ source, index, entry, symbol, target: measures[target.measure]!, to: target.at });
    }
    for (const { source, index, entry, symbol, target, to } of moves) {
        entry.ChordContainers.splice(entry.ChordContainers.indexOf(symbol), 1);
        target.findOrCreateStaffEntry(at(to), index, sheet.Staves[index]!).staffEntry.ChordContainers.push(symbol);
        // (a place that held only symbols, and holds none now, is no place)
        if (!entry.ChordContainers.length && !entry.VoiceEntries.length) {
            const container = entry.VerticalContainerParent;
            container.StaffEntries[index] = undefined as unknown as SourceStaffEntry;
            if (container.StaffEntries.every(e => !e)) source.VerticalSourceStaffEntryContainers.splice(source.VerticalSourceStaffEntryContainers.indexOf(container), 1);
        }
    }
    return moves.length > 0;
}

// ---- taught once -----------------------------------------------------------------------------------------------

/** What of OSMD's inner calculator is used here (protected, or not in its typings). */
interface Calculator {
    rules: { ChordSymbolXSpacing: number };
    calculateMeasureWidthFromStaffEntries(column: GraphicalMeasure[], least: number): number;
    calculateChordSymbolsXPositions(measure: GraphicalMeasure, index: number, system: MusicSystem): void;
}

/** What of OSMD's slur is used here (private in its typings). */
interface Slur {
    staffEntries: GraphicalStaffEntry[];
    calculatePlacement(skyBottomLine: unknown, staffLine: unknown): void;
}

/** A measure's lone symbols' places: those with no note of their staff, inside the measure (none in a measure not laid out). */
function loneEntries(measure: GraphicalMeasure) {
    if (!measure.parentSourceMeasure) return [];
    const length = measure.parentSourceMeasure.Duration.RealValue;
    return measure.staffEntries.filter(e => !e.graphicalVoiceEntries.length && e.graphicalChordContainers.length
        && e.relInMeasureTimestamp.RealValue > 0 && e.relInMeasureTimestamp.RealValue < length);
}

/** The places of a measure's staff, for its stops (places.ts). */
export function staffPlaces(measure: GraphicalMeasure | undefined): StaffPlace[] {
    if (!measure?.parentSourceMeasure) return [];
    const length = measure.parentSourceMeasure.Duration.RealValue;
    return measure.staffEntries.map(e => ({
        at: e.relInMeasureTimestamp.RealValue,
        x: e.PositionAndShape.RelativePosition.x,
        sounds: e.graphicalVoiceEntries.length > 0,
        wholeRest: e.graphicalVoiceEntries.every(v => v.notes.every(n => n.sourceNote.isRest() && n.sourceNote.Length.RealValue >= length)),
    }));
}

export function doubleSigns(osmd: OpenSheetMusicDisplay): void {
    writeDoubleSigns(OSMD, osmd.EngravingRules);
}

/** For an engraver, before it loads a score with tabs: their rhythm is written in them. */
export function writeTabs({ EngravingRules: rules }: OpenSheetMusicDisplay): void {
    rules.TabRhythmRendered = true;
    rules.TabTimeSignatureRendered = true;
}

let taught = false;

export function teachEngraver(): void {
    if (taught) return;
    taught = true;

    teachChordSymbols(OSMD);

    const calculator = OSMD.VexFlowMusicSheetCalculator.prototype as unknown as Calculator;
    const width = calculator.calculateMeasureWidthFromStaffEntries, place = calculator.calculateChordSymbolsXPositions;
    calculator.calculateMeasureWidthFromStaffEntries = function (column, least) {
        let wide = width.call(this, column, least);
        for (const measure of column) {
            if (!measure?.staffEntries.length || !measure.isVisible()) continue;
            const lone = loneEntries(measure);
            if (!lone.length) continue;
            const length = measure.parentSourceMeasure.Duration.RealValue;
            const symbols: SymbolAt[] = measure.staffEntries.flatMap(entry => entry.graphicalChordContainers.map(symbol => ({
                at: entry.relInMeasureTimestamp.RealValue / length, width: symbol.GraphicalLabel.PositionAndShape.Size.width, lone: lone.includes(entry),
            })));
            wide = wideEnough(wide, symbols, this.rules.ChordSymbolXSpacing);
        }
        return wide;
    };
    calculator.calculateChordSymbolsXPositions = function (measure, index, system) {
        place.call(this, measure, index, system);
        const lone = loneEntries(measure);
        if (!lone.length) return;
        const column = system.GraphicalMeasures[index] ?? [measure];
        const stops = stopsOf(column.map(staffPlaces), measure.parentSourceMeasure.Duration.RealValue, measure.beginInstructionsWidth,
            measure.PositionAndShape.Size.width - measure.endInstructionsWidth);
        const symbols = measure.staffEntries.flatMap(entry => entry.graphicalChordContainers.map(symbol => ({ entry, symbol })));
        const xs = placeSymbols(symbols.map(({ entry, symbol }) => {
            const w = symbol.GraphicalLabel.PositionAndShape.Size.width, shape = symbol.PositionAndShape;
            // (a symbol on a note is where the engraver put it: at its note's place, or its own in the measure)
            return lone.includes(entry)
                ? { width: w, lone: true as const, moment: entry.relInMeasureTimestamp.RealValue }
                : { width: w, lone: false as const, x: (shape.Parent === measure.PositionAndShape ? 0 : entry.PositionAndShape.RelativePosition.x) + shape.RelativePosition.x };
        }), stops, this.rules.ChordSymbolXSpacing);
        symbols.forEach(({ entry, symbol }, i) => {
            if (lone.includes(entry)) symbol.PositionAndShape.RelativePosition.x = xs[i]!;
        });
    };

    const slur = OSMD.GraphicalSlur.prototype as unknown as Slur, side = slur.calculatePlacement;
    slur.calculatePlacement = function (skyBottomLine, staffLine) {
        const all = this.staffEntries;
        this.staffEntries = all.filter(e => e.graphicalVoiceEntries.length);
        side.call(this, skyBottomLine, staffLine);
        this.staffEntries = all;
    };
}
