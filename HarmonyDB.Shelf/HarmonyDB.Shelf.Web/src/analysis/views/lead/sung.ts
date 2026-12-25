// What an arrangement gives the lead sheet over the piece's bars and chords: its words by their syllables, and what it says
// of the music — where it swings, slows down, quickens, fades out. Data in, data out.
//
//   syllablesOf(arrangement) → Syllable[]     in rows: words sung while others are (another voice's line) stand a row below
//   marksOf(arrangement)     → Marks

import { ON, orderOf, timeOf, vowelAt, type Arrangement } from '../arrangement/read';

export interface Syllable {
    text: string;
    /** its letters before the vowel: they stand before the syllable's place */
    lead: string;
    /** the word goes on after it */
    goesOn: boolean;
    start: number;
    end: number;
    center: number;
    /** the place of the chord heard with it: the bar from 0, how many beats into it */
    place: { bar: number; pos: number } | null;
    line: number;
    row: number;
    wordless: boolean;
    second: boolean;
}

export interface Marks {
    /** of every bar */
    swing: ('none' | 'eighths' | 'sixteenths')[];
    begins: { bar: number; pos: number; kind: 'slowing' | 'quickening' | 'fade' }[];
    /** the bars whose change of key or tempo a reader can do without */
    unimportant: Set<number>;
}

type Place = Parameters<typeof timeOf>[1];
const posOf = (place: Place) => place.beat - 1 + (place.at ? place.at.numerator / place.at.denominator : 0);

export function syllablesOf(arrangement: Arrangement): Syllable[] {
    const lines = arrangement.page.map(line => line.content.filter(piece => piece.syllables?.length)).filter(words => words.length);
    const first = (words: typeof lines[number]) => words[0]!.syllables![0]!.start;
    const rows: number[] = [], out: Syllable[] = [];
    lines.sort((a, b) => first(a) - first(b)).forEach((words, line) => {
        let row = rows.findIndex(end => end <= first(words) + 1e-3);
        if (row < 0) row = rows.length;
        rows[row] = words[words.length - 1]!.syllables!.at(-1)!.end;
        for (const word of words) {
            word.syllables!.forEach((syllable, i, all) => {
                // (a hyphen written inside a word is the one the sheet draws there)
                const goesOn = i < all.length - 1, from = i ? syllable.text.trimStart().replace(/^[-–]/, '') : syllable.text.trimStart();
                const text = goesOn ? from.trim().replace(/[-–]$/, '') : from.trim(), skipped = Array.from(syllable.text).length - Array.from(from).length;
                if (!text) return;
                const place = syllable.places.find(one => ON.has(one.relation))?.place;
                out.push({
                    text, lead: Array.from(text).slice(0, Math.max(0, vowelAt(syllable.text) - skipped)).join(''), goesOn, line, row,
                    start: syllable.start, end: syllable.end, center: syllable.center, place: place ? { bar: place.bar, pos: posOf(place) } : null,
                    wordless: word.wordless, second: word.secondVoice,
                });
            });
        }
    });
    return out;
}

export function marksOf(arrangement: Arrangement): Marks {
    let swing: Marks['swing'][number] = 'none';
    const begins = [...arrangement.tempoChanges.map(change => ({ place: change.from, kind: change.kind })), ...(arrangement.fadeOut ? [{ place: arrangement.fadeOut.from, kind: 'fade' as const }] : [])];
    return {
        swing: arrangement.bars.map(bar => (swing = bar.swing ?? swing)),
        begins: begins.sort((a, b) => orderOf(a.place) - orderOf(b.place)).map(({ place, kind }) => ({ bar: place.bar, pos: posOf(place), kind })),
        // (a change inside a bar is written with the next one)
        unimportant: new Set(arrangement.page.flatMap(line => line.content).flatMap(piece => (piece.change && piece.unimportant ? [piece.change.bar + (posOf(piece.change) > 0 ? 1 : 0)] : []))),
    };
}
