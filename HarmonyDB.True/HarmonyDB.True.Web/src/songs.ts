// The songs worked out (the shelf's showcase), in the site's order: the most opened first; and a song's chords.

import { useRead } from './answers.ts';
import { read, send } from './api.ts';
import type { Got, Schemas } from './shelf.ts';
import { slug } from './slugs.ts';

export interface Song {
    id: string;
    title: string;
    artists: string[];
    /** Its name in its address, one among its first artist's songs. */
    slug: string;
    /** The language it is sung in ("en"); null when it is not stated: a piece without words has none. */
    language: string | null;
    /** When it came to the list (ISO 8601). */
    added: string;
    /** Its chords; null when it has none. */
    chordsId: string | null;
    /** Whether it is chosen for the home page. */
    onHome: boolean;
}

export interface Chords {
    id: string;
    /** Who worked them out, as it is written with them. */
    madeBy: string | null;
    key: string | null;
    meter: string | null;
    beatsPerMinute: number | null;
    sheet: Schemas['NodeHtml'] | null;
    /** Whether there is something told about the song (song/Commentary.tsx). */
    told: boolean;
    /** Whether it has an arrangement: its words by their syllables, with its chords. */
    arrangement: boolean;
    /** Whether it has a score, and its recording to play with. */
    score: boolean;
    recording: boolean;
}

/** Each song's name in its address, by its id; of an artist's songs named alike the later ones get a number. */
function slugsOf(songs: Got<'/api/true/songs'>): Map<string, string> {
    const taken = new Set<string>();
    const slugs = new Map<string, string>();
    for (const song of [...songs].sort((one, other) => Date.parse(one.addedAt) - Date.parse(other.addedAt))) {
        const artist = slug(song.artists[0] ?? '');
        const name = slug(song.title);
        let free = name;
        for (let number = 2; taken.has(`${artist}/${free}`); number++) free = `${name}-${number}`;
        taken.add(`${artist}/${free}`);
        slugs.set(song.id, free);
    }
    return slugs;
}

export async function allSongs(): Promise<Song[]> {
    const songs = await read<Got<'/api/true/songs'>>('/api/true/songs');
    const slugs = slugsOf(songs);
    return songs.map(song => ({
        id: song.id,
        title: song.title,
        artists: song.artists,
        slug: slugs.get(song.id)!,
        // the language alone, without its country or script: songs are put together by it
        language: song.language?.split('-')[0] ?? null,
        added: song.addedAt,
        chordsId: song.chordsId ?? null,
        onHome: song.onHome,
    }));
}

async function chordsOf({ chordsId: id }: Song): Promise<Chords | null> {
    if (!id) return null;
    const chords = await read<Got<'/api/chords/{id}'>>(`/api/chords/${encodeURIComponent(id)}?kinds=sheet`);
    const facts = chords.header?.attributes;
    return {
        id,
        madeBy: chords.header?.madeBy ?? null,
        key: facts?.key ?? null,
        meter: facts?.timeSignature ?? null,
        beatsPerMinute: facts?.bpm ?? null,
        sheet: chords.content?.sheet?.root ?? null,
        told: chords.header?.kinds.includes('commentary') ?? false,
        arrangement: chords.header?.kinds.includes('arrangement') ?? false,
        score: chords.header?.kinds.includes('score') ?? false,
        recording: chords.header?.kinds.includes('recording') ?? false,
    };
}

const visited = new Set<string>();

/** Counts the opening of a song's page, once while the site stays open. */
export function countVisit(songId: string): void {
    if (visited.has(songId)) return;
    visited.add(songId);
    send(`/api/true/songs/${encodeURIComponent(songId)}/visits`).catch(console.error);
}

/** The songs in the reader's language first; otherwise the order stays. */
export function mineFirst<T extends { language: string | null }>(list: T[], language: string): T[] {
    return [...list.filter(one => one.language === language), ...list.filter(one => one.language !== language)];
}

/** The songs, read once for the whole page. */
export function useSongs(): Song[] | 'failed' | undefined {
    return useRead(allSongs, 'songs');
}

/** The chords of one song; `null` when it has none. */
export function useChords(song: Song): Chords | null | 'failed' | undefined {
    return useRead(() => chordsOf(song), `chords ${song.id}`);
}

/** How long ago, in the page's language: "3 days ago", "2 weeks ago". */
export function ago(when: string, language: string): string {
    const days = Math.max(0, Math.round((Date.now() - Date.parse(when)) / 86_400_000));
    const said = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });
    if (days < 14) return said.format(-days, 'day');
    if (days < 60) return said.format(-Math.round(days / 7), 'week');
    if (days < 730) return said.format(-Math.round(days / 30), 'month');
    return said.format(-Math.round(days / 365), 'year');
}

/** A day, in the page's language: "25 November 2026". */
export function day(when: string, language: string): string {
    return new Intl.DateTimeFormat(language, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(when));
}
