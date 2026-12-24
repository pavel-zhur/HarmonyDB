// What the picture of a song's link shows (server/picture.ts draws it): the beginning of its text with chords, line by
// line as the song's page has it, and its sections as the player's bar has them.

import { read } from './api.ts';
import { sheetFromApi, type Got } from './shelf.ts';
import type { Song } from './songs.ts';
import { linesOf, type SheetLine } from './song/lines.ts';
import { asRecorded, settingsOf } from './song/Tools.tsx';
import { pieceOf } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/piece';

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
