// An analysis of a recording, as an item of chords has it: the typed kinds of its content (the source contract's
// version 2) — its arrangement (bars and beats, keys, chords, words, sections: analysis/timeline.ts makes the time line of it), words with
// times, notes, a score, charts, and the recording with its separate instruments.

import { queryOptions, useQuery } from '@tanstack/react-query';
import { api, call, type Schemas } from '../api/client';
import { addressOf } from './address';

export type Lyrics = Schemas['SourceV2Lyrics'];
export type Notes = Schemas['SourceV2Notes'];
export type Score = Schemas['SourceV2Score'];
export type Chart = Schemas['SourceV2Chart'];
export type Recording = Schemas['SourceV2Recording'];
export type ChordsKind = Schemas['ChordsKind'];

/** The kinds the views of an analysis read. */
export const analysisKinds: ChordsKind[] = ['arrangement', 'lyrics', 'notes', 'score', 'chart', 'recording'];

/** Whether an item of chords is an analysis: it has an arrangement. */
export function isAnalysis(kinds: readonly ChordsKind[] | null | undefined): boolean {
    return !!kinds?.includes('arrangement');
}

/** How the analysis is read, by its id — or, opened by a share link (`share`: its token), through the link: for useAnalysis, and for one who waits for it outside a component. */
export function analysisQuery(chordsId: string, share?: string | null) {
    return queryOptions({
        queryKey: ['analysis', chordsId, share ?? null],
        queryFn: () => (share
            ? call(api.GET('/api/share/{token}/chords', { params: { path: { token: share }, query: { kinds: analysisKinds.join(',') } } }))
            : call(api.GET('/api/chords/{id}', { params: { path: { id: chordsId }, query: { kinds: analysisKinds.join(','), address: addressOf(chordsId) } } }))),
        // an analysis does not change while it is open
        staleTime: Infinity,
    });
}

/** The analysis, read by its id — or, opened by a share link (`share`: its token), through the link. */
export function useAnalysis(chordsId: string | null, share?: string | null) {
    return useQuery({ ...analysisQuery(chordsId ?? '', share), enabled: !!chordsId });
}
