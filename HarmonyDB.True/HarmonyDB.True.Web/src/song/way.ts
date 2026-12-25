// The way a song's arrangement is read (the shelf's wayOf.ts): it stands in the page's address, and what a person has chosen
// is kept for the song in this browser. A song opened with none in its address opens in the one kept; an address that comes
// with one, a link somebody sent, is followed and not kept.
//
// The view that is seen stands there too (views.ts); on a page opened with none in its address, the one last chosen.
//
//   const { way, setWay, view, part, open } = useAsked(song.id, offered, () => viewLastChosen);
//       open(view, part)     another view
//   linkSearch(address, view, part)                              // a link's

import { useCallback, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { seenIn, withSeen, type View } from './views.ts';
import type { Way } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/arrangement/wayOf';

const parts = ['variant', 'fingering'] as const;
const kept = (): Record<string, Way> => JSON.parse(localStorage.getItem('song-ways') ?? '{}') as Record<string, Way>;

const wayOf = (address: URLSearchParams): Way => ({ variant: address.get('variant'), fingering: address.get('fingering') });
function written(way: Way, address = new URLSearchParams()): URLSearchParams {
    const next = new URLSearchParams(address);
    for (const part of parts) if (way[part]) next.set(part, way[part]); else next.delete(part);
    return next;
}
/** What stands after a link to the song as it is seen: "?variant=simple&view=tabs&part=3". */
export const linkSearch = (address: URLSearchParams, view: View, part: number | null) => `?${withSeen(written(wayOf(address)), view, part)}`;

export function useAsked(songId: string, offered: readonly View[], lastView: () => View | undefined) {
    const [address, setAddress] = useSearchParams();
    const way = useMemo(() => wayOf(address), [address]), { view, part } = seenIn(address, offered);
    const put = useCallback((next: (address: URLSearchParams) => URLSearchParams) => setAddress(next, { replace: true, preventScrollReset: true }), [setAddress]);
    const named = (view: View) => (view === 'arrangement' ? null : view);
    useEffect(() => {
        const own = parts.some(part => address.has(part)) ? undefined : kept()[songId], last = view ? undefined : lastView();
        const seen = last && offered.includes(last) ? named(last) : null;
        if (own || seen) put(address => withSeen(own ? written(own, address) : address, seen ?? view, part));
        // (as the song is opened)
    }, [songId]);
    const setWay = useCallback((next: Way) => {
        const { [songId]: _, ...others } = kept();
        localStorage.setItem('song-ways', JSON.stringify(next.variant || next.fingering ? { ...others, [songId]: next } : others));
        put(address => written(next, address));
    }, [songId, put]);
    const open = useCallback((view: View, part: number | null = null) => put(address => withSeen(address, named(view), part)), [put]);
    return { way, setWay, view: view ?? 'arrangement', part, open };
}
