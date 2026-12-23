// What the picture of a song's link shows (server/picture.ts draws it): the beginning of its text with chords, line by
// line as the song's page has it, and its sections as the player's bar has them.

import { read } from './api.ts';
import { wordsOf } from './html.ts';
import { sheetFromApi, type Got } from './shelf.ts';
import type { Song } from './songs.ts';
import { asRecorded, settingsOf } from './song/Tools.tsx';
import { pieceOf } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/piece';

/** A piece of a chord's name, and where it stands: on the line, or small under or over it. */
export interface NamePart {
    text: string;
    place: 'line' | 'sub' | 'sup';
}

export type LinePart =
    | { is: 'text'; text: string; bold: boolean }
    /** `over`: flies over the words that follow it, and takes no room among them. `time`: when it sounds, in seconds, when known. */
    | { is: 'chord'; name: NamePart[]; over: boolean; time: number | null }
    /** In a mark of the key, the meter or the tempo: a drawing (the elements in an <svg>), as wide and as high in the letters' size; and the words by it. */
    | { is: 'sign'; box: string; inside: string; width: number; height: number }
    | { is: 'meter'; numbers: string[] }
    | { is: 'said'; text: string };

export interface SheetLine {
    parts: LinePart[];
    /** Its chords fly over it: it has room for them above. */
    double: boolean;
}

export interface Pictured {
    title: string;
    artists: string[];
    lines: SheetLine[];
    /** The song's sections, and its length, in seconds. */
    sections: { name: string; start: number; end: number }[];
    duration: number;
}

/** What the picture of the site's other pages shows. */
export interface SitePictured {
    says: string;
    taken: string[];
    made: string[];
}

const attribute = (tag: string, name: string) => new RegExp(`\\b${name}=(["'])(.*?)\\1`).exec(tag)?.[2] ?? '';

/** The lines of the sheet's own HTML (NodeHtml.asHtml), the one the page shows. */
function linesOf(html: string): SheetLine[] {
    const lines: SheetLine[] = [];
    // the elements open now, by what they mean here
    const open: string[] = [];
    let line: SheetLine | null = null, chord: NamePart[] | null = null;
    for (const [piece, drawing, inside, close, name, words] of html.matchAll(/(<svg[^>]*>)(.*?)<\/svg>|<(\/?)(\w+)[^>]*>|([^<]+)/gs)) {
        if (drawing) {
            const numbers = [...inside!.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(([, number]) => number!);
            const size = (name: string) => parseFloat(attribute(drawing, name));
            line!.parts.push(numbers.length ? { is: 'meter', numbers } : { is: 'sign', box: attribute(drawing, 'viewBox'), inside: inside!, width: size('width'), height: size('height') });
        } else if (words) {
            const text = wordsOf(words);
            if (chord) chord.push({ text, place: open.at(-1) === 'sub' || open.at(-1) === 'sup' ? open.at(-1) as NamePart['place'] : 'line' });
            else if (line && open.includes('mark')) line.parts.push({ is: 'said', text });
            else if (line) line.parts.push({ is: 'text', text, bold: open.includes('b') });
        } else if (close) {
            const closed = open.pop();
            if (closed === 'chord') chord = null;
            if (closed === 'line') line = null;
        } else {
            const classes = attribute(piece, 'class').split(' ');
            const means = classes.includes('chord') ? 'chord' : classes.includes('chords-line') ? 'line' : classes.includes('sheet-mark') ? 'mark' : classes.includes('flying') ? 'flying' : name!;
            if (means === 'line') lines.push(line = { parts: [], double: classes.includes('chords-double-line') });
            if (means === 'chord') line!.parts.push({ is: 'chord', name: chord = [], over: open.includes('flying'), time: parseFloat(attribute(piece, 'data-time')) || null });
            open.push(means);
        }
    }
    return lines;
}

export async function picturedOf(song: Song): Promise<Pictured | null> {
    if (!song.chordsId) return null;
    const { content } = await read<Got<'/api/chords/{id}'>>(`/api/chords/${encodeURIComponent(song.chordsId)}?kinds=sheet,timeline`);
    const root = content?.sheet?.root, piece = content?.timeline && pieceOf(content.timeline);
    return {
        title: song.title,
        artists: song.artists,
        lines: root ? linesOf(sheetFromApi(root).asHtml(settingsOf(asRecorded))) : [],
        sections: piece?.sections.map(({ name, start, end }) => ({ name, start, end })) ?? [],
        duration: piece?.duration ?? 0,
    };
}
