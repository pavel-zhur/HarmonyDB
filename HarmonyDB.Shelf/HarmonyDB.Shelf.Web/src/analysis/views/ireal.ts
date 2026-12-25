// The analysis written as an iReal Pro chart, and laid out in rows: what the iReal Pro view draws. Data in, data out.
//
//   barEntries(piece)        → Entry[][]: every bar's chords, and where each begins in it
//   writtenBars(piece)       → WrittenBar[]: every bar's cells, the meter where it changes, its fermatas
//   rowsOf(bars)             → Row[]: the bars in rows of sixteen cells, a part beginning a row
//   chordPieces(html)        → { root, kind, bass }: a chord's name as the sheet draws it (chords/view.tsx,
//                              chordNameHtml), taken apart into its root, its kind and its bass (HTML each)
//   kindLines(html)          → the kind on one line, or parted into two where it is too wide for one
//
// Writing a bar: a cell to each beat of its meter — 6/8, 9/8 and 12/8 a cell to each dotted beat; a meter of uneven
// beats (2+2+3/8) a cell to each eighth, its beats on the first of their groups. A chord stands in the cell of the beat
// it begins on; chords that share a beat take the cells after it, where they are free (the next bar's first, for one
// at a bar's end that the next bar begins holding); one that finds no cell is said over its bar ("also …"), not lost.
// A chord held from the bar before is written as slashes up to the bar's first chord; a bar it holds whole names it.
// A part (a section) begins by naming its chord. The meter is written at the first bar and where it changes, as iReal Pro
// writes it (2+2+3/8 as 7/8); a bar in a meter iReal Pro has not (it has 13; a free bar has none) is written in the meter
// before it, its cells that meter's (none before it: iReal Pro's own 4/4). A fermata stands over the chord sounding at
// its beat, or over the bar where that chord is one held from the bar before.
//
// The layout: a row is sixteen cells; a bar is as wide as its cells, four at least; a part begins a row, and inside a
// part a row's bars share it whole (only after the part's last bar is the rest of its row left blank).

import { partName, type Bar, type Part, type Piece } from '../piece';

/** A chord, N.C. or a stop, where it begins in its bar. */
export interface Entry {
    /** what is written: the chord's name as the analysis gives it, "N.C." or "‖" */
    name: string;
    /** a chord (not N.C., not a stop) */
    chord: boolean;
    /** where it begins in its bar, 0 … 1 (a share of the bar's beats, a short first bar's missing ones counted) */
    at: number;
    /** it goes on from the bar before */
    held: boolean;
    /** it begins after the start of its beat, which it shares with the chord before */
    later: boolean;
    /** a fermata over it */
    fermata: boolean;
}

/** A cell: a chord written in it, a slash (the chord before goes on), or nothing. */
export type Cell = Entry | 'slash' | null;

/** The meter as the chart writes it, iReal Pro's: "7/8" for 2+2+3/8. */
export interface WrittenMeter { top: string; bottom: string }

export interface WrittenBar {
    bar: Bar;
    /** the part (section) it is in, from 0; whether it begins it */
    part: number;
    start: boolean;
    cells: Cell[];
    /** the chords that find no cell: said over the bar */
    left: Entry[];
    /** the meter, at the first bar and where it changes (to one iReal Pro has); else null */
    meter: WrittenMeter | null;
    /** a fermata over the bar: over a chord held from the bar before */
    fermata: boolean;
}

// The meters iReal Pro has
const IREAL_METERS = new Set(['4/4', '3/4', '2/4', '5/4', '6/4', '7/4', '2/2', '3/2', '5/8', '6/8', '7/8', '9/8', '12/8']);
/** The roots iReal Pro writes (a bass among them is in its notation). */
export const IREAL_ROOTS = ['C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B'];

export const groupsOf = (timeSignature: string): number[] | null => {
    const sum = /^(\d+(?:\+\d+)+)\/\d+$/.exec(timeSignature);
    return sum ? sum[1]!.split('+').map(Number) : null;
};

/** A meter as iReal Pro writes it (a sum of groups as its whole: 2+2+3/8 as 7/8); null for one it has not (free, 3/8, 10/8 …). */
export function irealMeter(timeSignature: string): WrittenMeter | null {
    const parts = /^([\d+]+)\/(\d{1,2})$/.exec(timeSignature);
    if (!parts) return null;
    const n = parts[1]!.split('+').reduce((sum, x) => sum + Number(x), 0);
    return IREAL_METERS.has(`${n}/${parts[2]}`) ? { top: String(n), bottom: parts[2]! } : null;
}

/** How many cells a bar is written in, in the meter it is written in: a cell to a beat (6/8 two, 12/8 four; 7/8, a sum of uneven beats, seven); none: iReal Pro's 4/4, four. */
function cellCount(meter: WrittenMeter | null): number {
    if (!meter) return 4;
    const n = Number(meter.top);
    return [6, 9, 12].includes(n) ? n / 3 : n;
}

/** Where in a bar's `count` cells its place `at` (0 … 1, in its beats) is: a cell to a beat, or, in a meter of uneven beats, its beats on the first notes of their groups. */
export function cellPlace(at: number, timeSignature: string, count: number): number {
    const groups = groupsOf(timeSignature);
    if (!groups || groups.reduce((sum, n) => sum + n, 0) !== count) return at * count;
    const beat = at * groups.length, k = Math.min(groups.length - 1, Math.floor(beat));
    return groups.slice(0, k).reduce((sum, n) => sum + n, 0) + (beat - k) * groups[k]!;
}

/** A bar's chords as entries: each where it begins, and whether it goes on from the bar before (`before`: its last part). */
function entriesOf(bar: Bar, before: Part | null): Entry[] {
    const lead = bar.lacks?.end === 'start' ? bar.lacks.beats : 0, count = bar.beats.length + (bar.lacks?.beats ?? 0);
    const parts = bar.parts.flatMap((beat, k) => beat.map((part, j) => ({ part, at: (lead + k + part.at[0] / part.at[1]) / count, later: j > 0 })));
    // (one chord goes on while its name and its run are the same: a chord written again where it is struck again is a new one)
    const goesOn = (part: Part, prev: Part | null) => !!prev && partName(part) === partName(prev) && part.run === prev.run;
    const out: Entry[] = [];
    parts.forEach(({ part, at, later }, i) => {
        if (i > 0 && goesOn(part, parts[i - 1]!.part)) return;
        const name = partName(part);
        if (name === null) return;
        out.push({ name, chord: !!part.chord, at, held: i === 0 && !!part.chord && goesOn(part, before), later, fermata: false });
    });
    return out;
}

export function barEntries(piece: Piece): Entry[][] {
    let before: Part | null = null;
    return piece.bars.map(bar => {
        const entries = entriesOf(bar, before), last = bar.parts[bar.parts.length - 1]?.at(-1) ?? null;
        before = last?.chord ? last : null;
        return entries;
    });
}

/**
 * The bar's `count` cells: each entry in the cell of its beat — those on a beat first, then those later in a beat in
 * the cell after it where that is free; an entry held from the bar before not written (but where the bar holds it
 * whole, or the bar before could not write it at its end: `pushed`), slashes up to the first chord instead.
 */
function cellsOf(bar: Bar, entries: Entry[], pushed: string | null, count: number): { cells: Cell[]; left: Entry[] } {
    const cells: Cell[] = Array<Cell>(count).fill(null), whole = entries.every(e => e.held), left: Entry[] = [];
    const place = (entry: Entry) => cellPlace(entry.at, bar.timeSignature, count);
    const put = (entry: Entry, at: number) => {
        while (at < count && cells[at]) at++;
        if (at < count) cells[at] = entry;
        else left.push(entry);
    };
    for (const entry of entries) {
        if ((entry.held && !whole && !(entry === entries[0] && pushed !== null && entry.name === pushed)) || entry.later) continue;
        put(entry, Math.min(count - 1, Math.round(place(entry))));
    }
    for (const entry of entries) {
        if (!entry.later) continue;
        const at = Math.ceil(place(entry) - 1e-9);
        if (at < count && !cells[at]) cells[at] = entry;
        else left.push(entry);
    }
    if (entries[0]?.held) for (let i = 0; i < count && !cells[i]; i++) cells[i] = 'slash';
    return { cells, left };
}

/** The bars each part begins at: the first bar, and each section's after the first (bars before the first section are in the first part). */
function partStarts(piece: Piece): number[] {
    return [0, ...piece.sections.slice(1).map(s => s.from)];
}

export function writtenBars(piece: Piece): WrittenBar[] {
    const starts = partStarts(piece), out: WrittenBar[] = [];
    let meter: WrittenMeter | null = null, part = -1;
    const entriesByBar = barEntries(piece);
    piece.bars.forEach((bar, b) => {
        const start = starts.includes(bar.index);
        if (start) part++;
        const entries = entriesByBar[b]!;
        // (a part begins by naming its chord)
        if (start && entries[0]) entries[0].held = false;

        const own = irealMeter(bar.timeSignature), changed = !!own && (!meter || own.top !== meter.top || own.bottom !== meter.bottom);
        if (changed) meter = own;
        // a chord the bar before could not write at its end, that this bar begins holding, is written in its first cell
        const prev = out[out.length - 1], prevEntries = entriesByBar[b - 1];
        const end = prev?.left[prev.left.length - 1];
        const pushed = end && end === prevEntries?.[prevEntries.length - 1] ? end.name : null;
        const { cells, left } = cellsOf(bar, entries, pushed, cellCount(meter));
        if (prev && pushed !== null && cells[0] === entries[0] && entries[0]!.name === pushed) prev.left = prev.left.slice(0, -1);

        // a fermata over the chord sounding at its beat: the last written at or before its cell
        let fermata = false;
        const lead = bar.lacks?.end === 'start' ? bar.lacks.beats : 0, beats = bar.beats.length + (bar.lacks?.beats ?? 0);
        for (const k of bar.fermatas) {
            let at = Math.min(cells.length - 1, Math.round(cellPlace((lead + k - 1) / beats, bar.timeSignature, cells.length)));
            while (at >= 0 && !cells[at]) at--;
            const cell = at >= 0 ? cells[at]! : null;
            if (cell && cell !== 'slash') cell.fermata = true;
            else fermata = true;
        }
        out.push({ bar, part, start, cells, left, meter: changed ? own : null, fermata });
    });
    return out;
}

/** A section's mark: the intro "i", the others a letter each label, in the order the labels come; at its part's first bar. */
export function marksOf(piece: Piece): Map<number, string> {
    const letters = new Map<string, string>(), marks = new Map<number, string>();
    piece.sections.forEach((section, i) => {
        const label = section.label ?? section.name;
        if (!letters.has(label)) letters.set(label, label === 'intro' ? 'i' : String.fromCharCode(65 + [...letters.values()].filter(l => l !== 'i').length));
        marks.set(i === 0 ? 0 : section.from, letters.get(label)!);
    });
    return marks;
}

// ---- the rows ----------------------------------------------------------------------------------------------

const ROW = 16, LEAST = 4;

export interface Row {
    bars: WrittenBar[];
    /** the widths of its bars, in cells, then of the blank places after a part's last bar */
    widths: number[];
}

export const barWidth = (bar: WrittenBar) => Math.max(LEAST, bar.cells.length);

export function rowsOf(bars: readonly WrittenBar[]): Row[] {
    const rows: Row[] = [];
    for (let i = 0; i < bars.length;) {
        const part = bars[i]!.part, row: Row = { bars: [], widths: [] };
        let used = 0;
        do {
            row.bars.push(bars[i]!);
            row.widths.push(barWidth(bars[i]!));
            used += barWidth(bars[i]!);
            i++;
        } while (i < bars.length && bars[i]!.part === part && used + barWidth(bars[i]!) <= ROW);
        if (i >= bars.length || bars[i]!.part !== part) {
            for (let room = ROW - used; room > 0; room -= LEAST) row.widths.push(Math.min(LEAST, room));
        }
        rows.push(row);
    }
    return rows;
}

// ---- a chord's name taken apart ----------------------------------------------------------------------------

/** HTML as its pieces: a character of text each (an entity one), with the tag it stands in (sub, sup) or none. */
function charsOf(html: string): { ch: string; tag: string | null }[] {
    const out: { ch: string; tag: string | null }[] = [];
    let tag: string | null = null;
    for (const m of html.matchAll(/<(\/?)(\w+)[^>]*>|&[^;\s]+;|[\s\S]/gu)) {
        if (m[2] !== undefined) tag = m[1] ? null : m[2];
        else out.push({ ch: m[0], tag });
    }
    return out;
}

function htmlOf(chars: readonly { ch: string; tag: string | null }[]): string {
    let out = '', open: string | null = null;
    for (const { ch, tag } of chars) {
        if (tag !== open) {
            if (open) out += `</${open}>`;
            if (tag) out += `<${tag}>`;
            open = tag;
        }
        out += ch;
    }
    return open ? out + `</${open}>` : out;
}

const visible = (chars: readonly { ch: string }[]) => chars.map(c => (c.ch.startsWith('&') && c.ch.length > 1 ? '_' : c.ch)).join('');

/**
 * A chord's name as the sheet draws it (HTML: its text, and its small signs in sub and sup), taken apart: its root (the
 * note and its sharps or flats), its kind (the rest), its bass (after the slash, with the slash; null: none).
 */
export function chordPieces(html: string): { root: string; kind: string; bass: string | null } {
    const chars = charsOf(html), text = visible(chars);
    const root = /^[A-G](?:#+|b+)?/.exec(text)?.[0].length ?? 0;
    const slash = /\/[A-G](?:#+|b+)?$/.exec(text);
    const bass = slash && slash.index >= root ? slash.index : text.length;
    return { root: htmlOf(chars.slice(0, root)), kind: htmlOf(chars.slice(root, bass)), bass: bass < text.length ? htmlOf(chars.slice(bass)) : null };
}

/** A kind (HTML) as two lines where it is parted: before an added note, an altered one or a sus — where the longer line is the shortest; a kind with no such place, one line. */
export function kindLines(html: string): string[] {
    const chars = charsOf(html), text = visible(chars);
    const places = [...text.matchAll(/add|sus|[b#]\d/g)].map(m => m.index).filter(at => at > 0);
    if (!places.length) return [html];
    const at = places.reduce((best, p) => (Math.max(p, text.length - p) < Math.max(best, text.length - best) ? p : best));
    return [htmlOf(chars.slice(0, at)), htmlOf(chars.slice(at))];
}

/** Whether a bass (as drawn: "/Cb") is one iReal Pro writes. */
export function irealBass(bass: string): boolean {
    return IREAL_ROOTS.includes(bass.replace(/<[^>]+>/g, '').replace(/^\//, ''));
}
