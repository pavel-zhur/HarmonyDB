// An arrangement's lines (read.ts) on rows of a width. Data in, data out; no DOM. The page is set in a monospace, so a
// place on a row is a column.
//
// Where a chord stands is where its first letter stands. Over a syllable's vowel: the two are heard together. Over a line
// drawn after the syllable: the voice holds it, and the chord comes under it. Over empty room: the voice is silent.
//
// - The words have the spaces they are written with. Where a chord needs room — it comes later in a held syllable, it
//   sounds in a silence, the chord before it is still being written — the words part there: where the voice holds a
//   syllable, by a line; inside a word that parts only to make room, by a hyphen; elsewhere by empty room.
// - A text that has a place among the sung words stands above the chords, over its place: it moves nothing.
// - A row wider than the page is broken between words, each with all that belongs to it; a word is never torn.
//
//   layoutPage(lines, { columns, span }) → Row[]      span(item): the columns a chord, a text or a change takes

import { ON, UNDER, type ChordItem, type Item, type Line, type Relation, type SyllableItem, type Unit } from './read';

const CHORD_GAP = 1;

export interface Fly { col: number; item: Item; relation: Relation | null }
export type Run = { gap: number; mark: 'line' | 'hyphen' | null } | { text: string; item: Unit };
export type Row =
    | { kind: 'blank' }
    | { kind: 'free'; pieces: Unit[] }
    /** `runs` null: a row of chords alone; `above`: the texts over the chords */
    | { kind: 'words'; flies: Fly[]; above: Fly[]; runs: Run[] | null };
export interface How { columns: number; span: (item: Item) => number }

const size = (text: string) => Array.from(text).length;

interface Open { col: number; free: number; aboveFree: number; space: boolean; runs: Run[]; flies: Fly[]; above: Fly[] }
const EMPTY: Open = { col: 0, free: 0, aboveFree: 0, space: true, runs: [], flies: [], above: [] };

/** A word, or a few written together: what a row may not be broken inside of. A long text is cut into its words. */
type Atom = { piece: Unit; text: string };

/** A row with one more unit on it. */
function put(row: Open, unit: Atom[], span: How['span']): Open {
    const r: Open = { ...row, runs: [...row.runs], flies: [...row.flies], above: [...row.above] };
    const text = (item: Unit, words: string) => {
        if (!words) return;
        r.runs.push({ text: words, item });
        r.col += size(words);
        r.space = /\s$/.test(words);
    };
    const part = (to: number, mark: 'line' | 'hyphen' | null) => {
        if (to <= r.col) return;
        r.runs.push({ gap: to - r.col, mark });
        r.col = to;
        if (!mark) r.space = true;
    };
    const last = () => r.runs[r.runs.length - 1];
    const held = () => { const run = last(); return !!run && 'gap' in run && run.mark === 'line'; };
    const fly = (item: Item, col: number, relation: Relation | null) => {
        r.flies.push({ col, item, relation });
        r.free = col + span(item) + CHORD_GAP;
    };
    const over = (items: Item[], at: number) => {
        for (const item of items) {
            const col = Math.max(at, r.aboveFree);
            r.above.push({ col, item, relation: null });
            r.aboveFree = col + span(item) + CHORD_GAP;
        }
    };

    for (const { piece, text: written } of unit) {
        if (piece.kind === 'change') {
            fly(piece, Math.max(r.col, r.free), null);
            continue;
        }
        if (piece.kind === 'chord') {               // one that still sounds
            const col = Math.max(r.col, r.free);
            part(col + 1, null);
            fly(piece, col, null);
            continue;
        }
        if (piece.kind !== 'syllable') {
            text(piece, written);
            continue;
        }
        const chars = Array.from(piece.text), first = Math.max(0, chars.findIndex(c => /[\p{L}\p{N}]/u.test(c)));
        const stop = size(piece.text.trimEnd());         // where the spaces after it begin
        const before: SyllableItem['places'] = [], on: SyllableItem['places'] = [], under: SyllableItem['places'] = [], after: SyllableItem['places'] = [];
        for (const place of piece.places) {
            const { relation, items } = place, silent = !ON.has(relation) && !UNDER.has(relation);
            const to = silent ? (relation === 'leadIn' || (items[0]!.time ?? 0) < piece.time ? before : after) : ON.has(relation) && !on.length ? on : under;
            to.push(place);
        }
        const each = (list: SyllableItem['places'], act: (chord: ChordItem, relation: Relation) => void) => {
            for (const { relation, items } of list) {
                const chord = items.find((item): item is ChordItem => item.kind === 'chord');
                if (chord) act(chord, relation);
                // (over the chord of its place; without one, over where the words have come to)
                over(items.filter(item => item.kind !== 'chord'), chord ? r.flies[r.flies.length - 1]!.col : Math.max(0, r.col - 1));
            }
        };
        each(before, (chord, relation) => {
            const col = Math.max(r.space && r.col > 0 ? r.col - 1 : r.col, r.free);
            part(col + 1, null);
            fly(chord, col, relation);
        });
        if (on[0]) {
            const { relation, items } = on[0], vowel = Math.max(piece.vowel, first), chord = items.find(item => item.kind === 'chord');
            if (chord) {
                // (a hyphen the word itself has there is enough)
                const run = last(), hyphened = /^[-–]/.test(piece.text) || (!!run && 'text' in run && /[-–]$/.test(run.text));
                part(r.free - vowel, r.space ? null : held() ? 'line' : piece.inside && !hyphened ? 'hyphen' : null);
                fly(chord, r.col + vowel, relation);
            }
            over(items.filter(item => item.kind !== 'chord'), r.col + vowel);
        }
        text(piece, chars.slice(0, stop).join(''));
        each(under, (chord, relation) => {
            const col = Math.max(r.col, r.free);
            part(col + 1, 'line');
            fly(chord, col, relation);
        });
        let tail = chars.slice(stop).join('');
        each(after, (chord, relation) => {
            const col = Math.max(r.col, r.free);
            part(col, null);
            fly(chord, col, relation);
            if (tail) text(piece, tail);
            else part(col + 1, null);
            tail = '';
        });
        text(piece, tail);
    }
    return r;
}

/** Pieces as units a row may be broken between: a unit ends where a space does. */
function unitsOf(pieces: Unit[]): Atom[][] {
    const units: Atom[][] = [];
    let open: Atom[] = [];
    const add = (piece: Unit, text: string) => {
        open.push({ piece, text });
        if (!/\s$/.test(text)) return;
        units.push(open);
        open = [];
    };
    for (const piece of pieces) {
        if (piece.kind === 'syllable') add(piece, piece.text);
        else if (piece.kind === 'text') for (const word of piece.text.match(/\s+|\S+\s*/g) ?? []) add(piece, word);
        else add(piece, '');
    }
    if (open.length) units.push(open);
    return units;
}

const reach = (r: Open) => {
    const words = r.runs.map(run => ('gap' in run ? ' '.repeat(run.gap - 1) + '_' : run.text)).join('').trimEnd();
    return Math.max(size(words), r.free - CHORD_GAP, r.aboveFree - CHORD_GAP, 0);
};

export function layoutPage(lines: Line[], { columns, span }: How): Row[] {
    const rows: Row[] = [];
    for (const line of lines) {
        if (line.kind === 'blank' || line.kind === 'free') {
            rows.push(line);
        } else if (line.kind === 'sung') {
            // (a heading among the words stands in a row of its own before them)
            const headings = line.pieces.filter(piece => piece.kind === 'section');
            if (headings.length) rows.push({ kind: 'free', pieces: headings });
            let row = EMPTY;
            const close = () => rows.push({ kind: 'words', runs: row.runs, flies: row.flies, above: row.above });
            for (const unit of unitsOf(line.pieces.filter(piece => piece.kind !== 'section'))) {
                const next = put(row, unit, span);
                if (row.runs.length && reach(next) > columns) {
                    close();
                    row = put(EMPTY, unit, span);
                } else row = next;
            }
            close();
        } else {
            let flies: Fly[] = [], col = 0;
            const close = () => {
                if (flies.length) rows.push({ kind: 'words', flies, above: [], runs: null });
                flies = [];
                col = 0;
            };
            for (const item of line.items) {
                const width = span(item);
                if (flies.length && col + width > columns) close();
                flies.push({ col, item, relation: null });
                col += width + CHORD_GAP;
            }
            close();
            if (line.under.length) rows.push({ kind: 'free', pieces: line.under });
        }
    }
    return rows;
}
