// What of a song's page works only in a browser: the player and the views of the analysis, the shelf's own. Loaded after
// the page is shown (SongPage.tsx). They say their words through the shelf's dictionary, read the analysis through its
// client, and are given both here.

import { useEffect, type ReactNode, type RefObject } from 'react';
import { I18nextProvider } from 'react-i18next';
import { QueryClientProvider } from '@tanstack/react-query';
import { i18n } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/i18n';
import { queryClient } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/data/queryClient';
import { chordsMedia } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/data/media';
import { player } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/player/controller';
import { AnalysisPlayer } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/player/AnalysisPlayer';
import { AnalysisView, hasView, useViewSound, type ViewName } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/AnalysisView';
import { analysisQuery } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/data/analysis';
import { movedScore } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/moved';
import { scorePartNames } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/partNames';
import { useAnalysisPiece } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/useAnalysisPiece';
import { useFollowLit } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/follow';
import { Toaster } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/kit/Toaster';
import type { NoteAlteration } from '../shelf.ts';
import { language } from '../words.ts';
import { midi } from './midi.ts';

await i18n.changeLanguage(language);

function Shelf({ children }: { children: ReactNode }) {
    return (
        <I18nextProvider i18n={i18n}>
            <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        </I18nextProvider>
    );
}

export function playFrom(seconds: number): void {
    player.playFrom(seconds);
}

/** `tone`: semitones from the recording's key it is shown and sounds in. `wanted`: where play was asked for before the player was there, seconds; null: it was not. */
export function Player({ chordsId, title, artists, tone, wanted }: { chordsId: string; title: string; artists: string; tone: number; wanted: number | null }) {
    useEffect(() => {
        if (wanted !== null) player.playFrom(wanted);
        // what was asked for and has not begun is not wanted once the page is left
        return () => player.forgetWanted();
        // (what was asked for before is asked once)
    }, []);
    // (told after the recording is opened: it opens in its own key)
    useEffect(() => player.setTranspose(tone), [chordsId, tone]);
    return (
        <Shelf>
            <AnalysisPlayer chordsId={chordsId} share={null} name={{ title, subtitle: artists }} />
            <Toaster />
        </Shelf>
    );
}

/** The open view sounds in the last one's place, and what sounds is kept in sight. */
export function Following({ view, box }: { view: ViewName; box: RefObject<HTMLElement | null> }) {
    useViewSound(view);
    useFollowLit(box, view);
    return null;
}

export function View({ name, chordsId, zoom, tone, waiting, failed }: { name: Exclude<ViewName, 'text'>; chordsId: string; zoom: number; tone: number; waiting: ReactNode; failed: ReactNode }) {
    return <Shelf><Read name={name} chordsId={chordsId} zoom={zoom} tone={tone} waiting={waiting} failed={failed} /></Shelf>;
}

function Read({ name, chordsId, zoom, tone, waiting, failed }: Parameters<typeof View>[0]) {
    const { analysis, piece } = useAnalysisPiece(chordsId);
    if (analysis.isError) return failed;
    if (!analysis.data || !piece) return waiting;
    return <AnalysisView name={name} analysis={analysis.data} piece={piece} chordsId={chordsId} zoom={zoom} tone={tone} />;
}

/** The files of the recording: its instruments apart. */
export const files = (chordsId: string) => chordsMedia(chordsId);

/** What of the analysis can be saved (Download.tsx). */
export async function material(chordsId: string) {
    const analysis = await queryClient.fetchQuery(analysisQuery(chordsId)), { content } = analysis, score = content?.score, times = score?.times;
    return {
        has: hasView(analysis, null),
        words: content?.lyrics?.lines.some(line => line.start != null) ? content.lyrics : null,
        ireal: content?.chart?.iReal ?? null,
        musicXml: (tone: number, alteration: NoteAlteration | null) => movedScore(score!.musicXml, tone, alteration),
        midi: score && times ? (tone: number) => midi({ ...score, times }, scorePartNames(score.musicXml, name => name), tone) : null,
    };
}
