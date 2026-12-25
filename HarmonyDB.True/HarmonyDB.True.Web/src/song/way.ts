// The way a song's arrangement is read (the shelf's wayOf.ts): it stands in the page's address, and what a person has chosen
// is kept for the song in this browser. A song opened with none in its address opens in the one kept; an address that comes
// with one, a link somebody sent, is followed and not kept.
//
//   const [way, setWay] = useWay(song.id);
//   wayOf(new URLSearchParams(location.search)), searchOf(way)   // "?variant=simple&fingering=capo2"; "" as it is written

import { useCallback, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import type { Way } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/arrangement/wayOf';

const parts = ['variant', 'fingering'] as const;
const kept = (): Record<string, Way> => JSON.parse(localStorage.getItem('song-ways') ?? '{}') as Record<string, Way>;

export const wayOf = (address: URLSearchParams): Way => ({ variant: address.get('variant'), fingering: address.get('fingering') });
function written(way: Way, address = new URLSearchParams()): URLSearchParams {
    const next = new URLSearchParams(address);
    for (const part of parts) if (way[part]) next.set(part, way[part]); else next.delete(part);
    return next;
}
export function searchOf(way: Way): string {
    const search = written(way).toString();
    return search && `?${search}`;
}

export function useWay(songId: string): [Way, (way: Way) => void] {
    const [address, setAddress] = useSearchParams();
    const way = useMemo(() => wayOf(address), [address]);
    const show = useCallback((next: Way) => setAddress(address => written(next, address), { replace: true, preventScrollReset: true }), [setAddress]);
    useEffect(() => {
        const own = kept()[songId];
        if (own && !parts.some(part => address.has(part))) show(own);
        // (as the song is opened)
    }, [songId]);
    const choose = useCallback((next: Way) => {
        const { [songId]: _, ...others } = kept();
        localStorage.setItem('song-ways', JSON.stringify(next.variant || next.fingering ? { ...others, [songId]: next } : others));
        show(next);
    }, [songId, show]);
    return [way, choose];
}
