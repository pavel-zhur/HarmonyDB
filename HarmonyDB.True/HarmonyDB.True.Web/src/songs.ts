// The songs worked out: the shelf's showcase, read as a guest — the playlist its configuration names, every song of
// it, and a song's chords.

import { useEffect, useState } from 'react';
import type { Got, Schemas } from './shelf.ts';

export interface Song {
    id: string;
    title: string;
    artists: string[];
    /** When it came to the list. */
    added: Date;
}

export interface Chords {
    key: string | null;
    meter: string | null;
    beatsPerMinute: number | null;
    sheet: Schemas['NodeHtml'] | null;
}

async function read<T>(address: string): Promise<T> {
    const answer = await fetch(address, { headers: { Accept: 'application/json' } });
    if (!answer.ok) throw new Error(`${address}: ${answer.status}`);
    return await answer.json() as T;
}

let showcase: Promise<string | null> | undefined;
let list: Promise<Song[]> | undefined;

function showcaseId(): Promise<string | null> {
    showcase ??= read<Got<'/api/app/configuration'>>('/api/app/configuration').then(configuration => configuration.showcasePlaylistId ?? null);
    return showcase;
}

async function all(): Promise<Song[]> {
    const playlist = await showcaseId();
    if (!playlist) return [];

    const songs: Song[] = [];
    let seen = 0;
    for (;;) {
        const page = await read<Got<'/api/playlists/{id}/songs'>>(`/api/playlists/${playlist}/songs?sort=order&offset=${seen}`);
        seen += page.rows.length;
        // a row that is a song (a playlist may also hold chords on their own: not shown here)
        for (const row of page.rows) {
            if (row.songId) songs.push({ id: row.songId, title: row.title, artists: row.artists, added: new Date(row.addedAt) });
        }
        if (page.rows.length === 0 || seen >= page.total) return songs;
    }
}

async function chordsOf(songId: string): Promise<Chords | null> {
    const playlist = await showcaseId();
    if (!playlist) return null;
    const song = await read<Got<'/api/playlists/{id}/songs/{songId}'>>(`/api/playlists/${playlist}/songs/${encodeURIComponent(songId)}`);
    const id = song.variants[0]?.chords?.id;
    if (!id) return null;
    const chords = await read<Got<'/api/chords/{id}'>>(`/api/chords/${encodeURIComponent(id)}?kinds=sheet`);
    const facts = chords.header?.attributes;
    return {
        key: facts?.key ?? null,
        meter: facts?.timeSignature ?? null,
        beatsPerMinute: facts?.bpm ?? null,
        sheet: chords.content?.sheet?.root ?? null,
    };
}

/** What is being read: `undefined` while it is, `'failed'` when it could not be. */
function useRead<T>(start: () => Promise<T>, of: string): T | 'failed' | undefined {
    const [read, setRead] = useState<{ of: string; value: T | 'failed' }>();

    useEffect(() => {
        let gone = false;
        start().then(
            value => { if (!gone) setRead({ of, value }); },
            (error: unknown) => {
                console.error(error);
                if (!gone) setRead({ of, value: 'failed' });
            },
        );
        return () => { gone = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [of]);

    return read?.of === of ? read.value : undefined;
}

/** The songs, read once for the whole page. */
export function useSongs(): Song[] | 'failed' | undefined {
    return useRead(() => (list ??= all()), 'songs');
}

/** The chords of one song; `null` when it has none. */
export function useChords(songId: string): Chords | null | 'failed' | undefined {
    return useRead(() => chordsOf(songId), songId);
}

/** How long ago, in the page's language: "3 days ago", "2 weeks ago". */
export function ago(when: Date, language: string): string {
    const days = Math.max(0, Math.round((Date.now() - when.getTime()) / 86_400_000));
    const said = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });
    if (days < 14) return said.format(-days, 'day');
    if (days < 60) return said.format(-Math.round(days / 7), 'week');
    if (days < 730) return said.format(-Math.round(days / 30), 'month');
    return said.format(-Math.round(days / 365), 'year');
}

/** A day, in the page's language: "25 November 2026". */
export function day(when: Date, language: string): string {
    return new Intl.DateTimeFormat(language, { day: 'numeric', month: 'long', year: 'numeric' }).format(when);
}
