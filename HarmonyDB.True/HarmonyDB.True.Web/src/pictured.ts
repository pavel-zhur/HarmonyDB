// What the picture of a song's link shows (server/picture.ts draws it): the beginning of a view of the song, of what the
// song's page has it from, and its sections as the player's bar has them.

import { read } from './api.ts';
import { asWritten, sheetOf, type Got, type Schemas } from './shelf.ts';
import type { Song } from './songs.ts';
import { linesOf, type SheetLine } from './song/lines.ts';
import { asRecorded, settingsOf } from './song/shown.ts';
import type { View } from './song/views.ts';
import { language } from './words.ts';
import { timelineOf } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/timeline';
import { pieceOf, type Piece } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/piece';

type Content = NonNullable<Got<'/api/chords/{id}'>['content']>;

export interface Pictured {
    title: string;
    artists: string[];
    view: View;
    /** The score's part its tab is of, by its place in the score; null: the first there is. */
    part: number | null;
    /** The text with chords, line by line as the song's page has it. */
    lines: SheetLine[];
    piece: Piece;
    arrangement: Schemas['SourceV2Arrangement'];
    lyrics: Content['lyrics'];
    score: Content['score'];
    chart: Content['chart'];
    /** What is told of the song, in the language of the module, as it is written (Markdown). */
    told: string | null;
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

/** What each view is made from, beside the arrangement. */
const MADE_FROM: Partial<Record<View, string>> = { lead: 'lyrics', score: 'score', tabs: 'score', band: 'chart', commentary: 'commentary' };

/** Null: there is no such view of the song. */
export async function picturedOf(song: Song, view: View, part: number | null): Promise<Pictured | null> {
    if (!song.chordsId) return null;
    const kinds = ['arrangement', 'recording', ...MADE_FROM[view] ? [MADE_FROM[view]] : []].join(',');
    const { content } = await read<Got<'/api/chords/{id}'>>(`/api/chords/${encodeURIComponent(song.chordsId)}?kinds=${kinds}`);
    if (!content?.arrangement) return null;
    const texts = content.commentary?.texts;
    if (((view === 'score' || view === 'tabs') && !content.score) || (view === 'commentary' && !texts?.length)) return null;
    const piece = pieceOf(timelineOf(content.arrangement, content.recording?.duration ?? null, asWritten));
    return {
        title: song.title,
        artists: song.artists,
        view, part, piece,
        lines: view === 'arrangement' ? linesOf(sheetOf(content.arrangement, asWritten).asHtml(settingsOf(asRecorded))) : [],
        arrangement: content.arrangement, lyrics: content.lyrics, score: content.score, chart: content.chart,
        told: texts ? (texts.find(one => one.language === language) ?? texts[0]!).markdown : null,
        sections: piece.sections.map(({ name, start, end }) => ({ name, start, end })),
        duration: piece.duration,
    };
}
