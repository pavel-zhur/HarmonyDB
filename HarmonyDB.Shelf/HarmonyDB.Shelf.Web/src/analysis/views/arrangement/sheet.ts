// The text with chords an arrangement makes, read the way it is (wayOf.ts): the sheet's own classes, for the plain text, the
// circle of fifths, the picture of a link. The .NET side makes the same of the arrangement as it is written
// (HarmonyDB.Analyses.Api, Services/ArrangementSheet.cs).
//
//   sheetOf(arrangement, way) → NodeHtml
//   sheetOf(arrangement, way, fret => 'capo 5')   // the capo that moves in the song told where it moves, in these words
//
// The page's lines (read.ts), each in rows of the text: over sung words the chords stand in a row of their own, a chord over
// its syllable's vowel; where one has no room after the one before it, its word moves right, whole, and a chord of the
// same word goes after it. A row of chords alone has them one after another. A change of the key, the meter or the
// tempo stands on a row of its own. What the maker marks as unimportant is left out, and so is a chord that only still sounds.

import { NodeChord, NodeHtml, NodeMark, NodeText, SheetBar, SheetKey, SheetPlace, SheetTempo, SheetTimes, type NodeChild } from '../../../lib/representations';
import { ON, UNDER, orderOf, readPage, type Arrangement, type ChangeItem, type ChordItem, type Item, type SyllableItem, type TextItem, type Unit } from './read';
import { reading } from './readings';
import type { Way } from './wayOf';

/** A row of chords alone is broken here, columns. */
const WIDTH = 56;

const size = (text: string) => Array.from(text).length;
const textNode = (text: string) => new NodeText(text).asChild();
const isSaid = (item: TextItem) => !item.unimportant && !!item.text.trim();
const placeIn = ({ bar, beat, at }: ChordItem['place']) => new SheetPlace(bar + 1, beat, at?.numerator ? `${at.numerator}/${at.denominator}` : null);

/** What stands at a column over the words. */
interface Over<T> { col: number; item: T }

export function sheetOf(arrangement: Arrangement, way: Way, capoSaid?: (fret: number) => string): NodeHtml {
    const { variant, fingering, named, key } = reading(arrangement, way);
    const moves = new Set(fingering?.capoChanges.map(move => orderOf(move.place)));
    const keyed = (value: string) => SheetKey.parse(key(SheetKey.parse(value)));
    const nameOf = (item: ChordItem) => (item.silent ? item.name : named(item));
    const chordNode = (item: ChordItem) => {
        const [degree = null, bassDegree = null] = item.degree?.split(' / ') ?? [];
        return new NodeChord({ degree, bassDegree, place: placeIn(item.place), children: [textNode(nameOf(item))] }).asChild();
    };
    const markNode = (change: ChangeItem): NodeChild | null => (change.key || change.meter || change.tempo ? new NodeMark({
        key: change.key ? keyed(change.key) : null,
        tempo: change.tempo && new SheetTempo(change.tempo.bpm, change.tempo.beatUnit.denominator, change.tempo.beatUnit.dotted),
        meter: !!change.meter, place: placeIn(change.place),
    }).asChild() : null);

    const children: NodeChild[] = [];
    // the last row is of chords alone: words that are not under them stand apart from it
    let bare = false;
    const row = (nodes: NodeChild[], is: 'chords' | 'over' | 'words' | 'other' = 'other') => {
        if (is === 'words' && bare) children.push(textNode('\n'));
        children.push(...nodes, textNode('\n'));
        bare = is === 'chords';
    };
    const marks = (items: Unit[]) => {
        const nodes = items.flatMap(item => (item.kind === 'change' ? markNode(item) ?? [] : []));
        if (nodes.length) row(nodes.flatMap((node, i) => (i ? [textNode(' '), node] : [node])));
        if (capoSaid) for (const item of items) if (item.kind === 'change' && item.capo !== null && moves.has(orderOf(item.place))) row([textNode(capoSaid(item.capo))]);
    };
    const free = (pieces: Unit[]) => {
        const heading = pieces.some(piece => piece.kind === 'section');
        const text = pieces.map(piece => (piece.kind === 'section' ? piece.name ?? '' : piece.kind === 'text' && (isSaid(piece) || !piece.text.trim()) ? piece.text : '')).join('').trimEnd();
        if (!heading) marks(pieces);
        if (text) row([heading ? new NodeHtml({ name: 'b', children: [textNode(text)] }).asChild() : textNode(text)], heading ? 'other' : 'words');
        if (heading) marks(pieces);
    };
    /** A row over the words: each thing at its column. */
    const over = <T>(all: Over<T>[], node: (item: T) => NodeChild, wide: (item: T) => number, is: 'over' | 'words') => {
        let col = 0;
        if (all.length) row(all.flatMap(one => {
            const gap = one.col - col;
            col = one.col + wide(one.item);
            return gap > 0 ? [textNode(' '.repeat(gap)), node(one.item)] : [node(one.item)];
        }), is);
    };

    const chords = (items: Item[], under: Unit[]) => {
        marks(items);
        let nodes: NodeChild[] = [], col = 0;
        for (const item of items) {
            const text = item.kind === 'chord' && !item.still ? nameOf(item) : item.kind === 'text' && isSaid(item) ? item.text.trim() : null;
            if (text === null) continue;
            if (nodes.length && col + 1 + size(text) > WIDTH) {
                row(nodes, 'chords');
                nodes = [];
                col = 0;
            }
            if (nodes.length) {
                nodes.push(textNode(' '));
                col++;
            }
            nodes.push(item.kind === 'chord' ? chordNode(item) : textNode(text));
            col += size(text);
        }
        if (nodes.length) row(nodes, 'chords');
        if (under.length) {
            // (what the maker wrote under these chords)
            bare = false;
            free(under);
        }
    };

    const sung = (pieces: Unit[]) => {
        const headings = pieces.filter(piece => piece.kind === 'section');
        if (headings.length) free(headings);
        marks(pieces.flatMap(piece => (piece.kind === 'syllable' ? piece.places.flatMap(place => place.items) : [piece])));

        const words: { text: string; of: SyllableItem | null }[] = [], flies: Over<ChordItem>[] = [], above: Over<TextItem>[] = [];
        // the word being written: where it begins, among the words and in columns; and the first column free over the words
        let col = 0, word = 0, wordCol = 0, freeCol = 0, aboveFree = 0, left = false;
        const write = (text: string, of: SyllableItem | null) => {
            if (!text) return;
            words.push({ text, of });
            col += size(text);
            if (/\s$/.test(text)) [word, wordCol] = [words.length, col];
        };
        const fly = (item: ChordItem, at: number) => {
            if (at < freeCol) {
                if (flies.at(-1)!.col < wordCol) {
                    const by = freeCol - at;
                    words.splice(word, 0, { text: ' '.repeat(by), of: null });
                    word++;
                    [col, wordCol] = [col + by, wordCol + by];
                }
                at = freeCol;
            }
            flies.push({ col: at, item });
            freeCol = at + size(nameOf(item)) + 1;
            return at;
        };
        /** The things of one place: the chord over the column, the texts over the chord. */
        const put = (items: Item[], at: number) => {
            for (const item of items) if (item.kind === 'chord' && !item.still) at = fly(item, at);
            for (const item of items) if (item.kind === 'text' && isSaid(item)) {
                at = Math.max(at, aboveFree);
                above.push({ col: at, item });
                aboveFree = at + size(item.text.trim()) + 1;
            }
        };
        for (const piece of pieces) {
            if (piece.kind === 'text') {
                // (the space after what is left out goes with it)
                if (isSaid(piece) || (!piece.text.trim() && !left)) write(piece.text, null);
                left = !!piece.text.trim() && !isSaid(piece);
                continue;
            }
            if (piece.kind !== 'syllable') continue;
            left = false;
            const core = piece.text.trimEnd(), first = Math.max(0, Array.from(core).findIndex(c => /[\p{L}\p{N}]/u.test(c)));
            const before: Item[][] = [], on: Item[][] = [], after: Item[][] = [];
            for (const { relation, items } of piece.places) {
                (ON.has(relation) ? on : !UNDER.has(relation) && (relation === 'leadIn' || (items[0]!.time ?? 0) < piece.time) ? before : after).push(items);
            }
            for (const items of before) {
                const begins = col === wordCol;
                put(items, begins && col > 0 ? col - 1 : col);
                // the word comes after where the chord begins
                if (begins && flies.length) write(' '.repeat(Math.max(0, flies.at(-1)!.col + 1 - col)), null);
            }
            for (const items of on) put(items, col + Math.max(piece.vowel, first));
            write(core, piece);
            for (const items of after) put(items, col);
            write(piece.text.slice(core.length), null);
        }
        const text = words.map(one => one.text).join('').trimEnd();
        over(above, item => textNode(item.text.trim()), item => size(item.text.trim()), 'words');
        over(flies, chordNode, item => size(nameOf(item)), 'over');
        if (text) row(words.map(({ text, of }) => (of ? new NodeText(text, of.time, of.end) : new NodeText(text)).asChild()), flies.length ? 'other' : 'words');
    };

    for (const line of readPage(arrangement, variant, fingering)) {
        if (line.kind === 'blank') row([]);
        else if (line.kind === 'free') free(line.pieces);
        else if (line.kind === 'chords') chords(line.items, line.under);
        else sung(line.pieces);
    }
    children.pop();

    const keys = [...new Set(arrangement.bars.flatMap(bar => bar.keys).flatMap(mark => mark.key ?? []))].map(keyed);
    return new NodeHtml({
        name: 'pre', keys: keys.length ? keys : null, children,
        times: new SheetTimes({ end: arrangement.end, bars: arrangement.bars.map(bar => new SheetBar({ beats: bar.beats, timeSignature: bar.timeSignature })) }),
    });
}
