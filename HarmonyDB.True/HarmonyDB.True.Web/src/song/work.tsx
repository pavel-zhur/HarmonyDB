// What of a song's page works only in a browser: the player and the views of the analysis, the shelf's own. Loaded after
// the page is shown (SongPage.tsx). They say their words through the shelf's dictionary, read the analysis through its
// client, and are given both here.

import { useEffect, type ComponentProps, type ReactNode, type RefObject } from 'react';
import { I18nextProvider } from 'react-i18next';
import { QueryClientProvider } from '@tanstack/react-query';
import { i18n } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/i18n';
import { queryClient } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/data/queryClient';
import { chordsMedia } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/data/media';
import { player } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/player/controller';
import { AnalysisPlayer } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/player/AnalysisPlayer';
import { AnalysisView, hasView, useViewSound } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/AnalysisView';
import { analysisQuery } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/data/analysis';
import { movedScore } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/moved';
import { scorePartNames } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/partNames';
import { pieceOf } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/piece';
import { irealShown } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/IRealView';
import { useAnalysisPiece } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/useAnalysisPiece';
import { useFollowLit } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/follow';
import type { Way } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/arrangement/wayOf';
import type { Writing } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/lead/layout';
import { Toaster } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/kit/Toaster';
import { timelineOf } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/timeline';
import type { NoteAlteration } from '../shelf.ts';
import { language } from '../words.ts';
import { Commentary, commentaryQuery, toldIn } from './Commentary.tsx';
import { chordsJson, chordsScore, type About } from './chordFiles.ts';
import { Easier as EasierButton } from './Easier.tsx';
import { Held as HeldChord } from './Held.tsx';
import { midi } from './midi.ts';
import { PartsTool, WritingTool } from './OwnTools.tsx';
import type { View as Seen } from './views.ts';
import { capoFor } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/tabs/chosen';
import { stringParts, tabsFile } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/tabs/tabs';
import { waysOf } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/tabs/ways';

await i18n.changeLanguage(language);

function Shelf({ children }: { children: ReactNode }) {
    return (
        <I18nextProvider i18n={i18n}>
            <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        </I18nextProvider>
    );
}

/** A chord of the view held down (Held.tsx). */
export function Held(props: ComponentProps<typeof HeldChord>) {
    return <QueryClientProvider client={queryClient}><HeldChord {...props} /></QueryClientProvider>;
}

/** The arrangement's variants and the ways to take its chords, behind a button (Easier.tsx). */
export function Easier(props: ComponentProps<typeof EasierButton>) {
    return <Shelf><EasierButton {...props} /></Shelf>;
}

/** The lead sheet's and the score's own buttons (OwnTools.tsx). */
export function LeadWriting(props: ComponentProps<typeof WritingTool>) {
    return <Shelf><WritingTool {...props} /></Shelf>;
}
export function ScoreParts(props: ComponentProps<typeof PartsTool>) {
    return <Shelf><PartsTool {...props} /></Shelf>;
}

/** The arrangement's page with the player: what sounds, and a tap. */
export { Following as Sounds, pressed } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/arrangement/sounding';

/** `tone`: semitones from the recording's key it is shown and sounds in. `wanted`: where play was asked for before the player was there, seconds; null: it was not. */
export function Player({ chordsId, title, artists, tone, way, wanted }: { chordsId: string; title: string; artists: string; tone: number; way: Way; wanted: number | null }) {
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
            <AnalysisPlayer chordsId={chordsId} share={null} name={{ title, subtitle: artists }} way={way} />
            <Toaster />
        </Shelf>
    );
}

/** The open view sounds in the last one's place, and what sounds is kept in sight. */
export function Following({ view, box }: { view: Seen; box: RefObject<HTMLElement | null> }) {
    return view === 'commentary' ? <Sounding view="arrangement" /> : <Followed view={view} box={box} />;
}

/** (what is told is read at the reader's own pace: the page stays where it is, and sounds as the arrangement) */
function Sounding({ view }: { view: Exclude<Seen, 'commentary'> }) {
    useViewSound(view);
    return null;
}

function Followed({ view, box }: { view: Exclude<Seen, 'commentary'>; box: RefObject<HTMLElement | null> }) {
    useFollowLit(box, view);
    return <Sounding view={view} />;
}

interface Reading { chordsId: string; zoom: number; tone: number; way: Way; writing: Writing; hiddenParts: ReadonlySet<number>; pageCapo: { fret: number; put: (fret: number) => void }; pagePart: { index: number | null; put: (index: number) => void }; waiting: ReactNode; failed: ReactNode }

/** `told`: the language chosen for what is told of the song; null: the page's. */
export function View({ name, told, onTold, ...rest }: {
    name: Exclude<Seen, 'arrangement'>; told: string | null; onTold: (language: string) => void;
} & Reading) {
    return <Shelf>{name === 'commentary' ? <Commentary {...rest} chosen={told} onChoose={onTold} /> : <Read name={name} {...rest} />}</Shelf>;
}

function Read({ waiting, failed, ...rest }: { name: Exclude<Seen, 'arrangement' | 'commentary'> } & Reading) {
    const { analysis, piece } = useAnalysisPiece(rest.chordsId, null, rest.way);
    if (analysis.isError) return failed;
    if (!analysis.data || !piece) return waiting;
    return <AnalysisView {...rest} analysis={analysis.data} piece={piece} />;
}

/** The files of the recording: its instruments apart. */
export const files = (chordsId: string) => chordsMedia(chordsId);

/** What of the analysis can be saved (Download.tsx). */
export async function material(chordsId: string, about: About, told: boolean, way: Way) {
    const [analysis, commentary] = await Promise.all([queryClient.fetchQuery(analysisQuery(chordsId)), told ? queryClient.fetchQuery(commentaryQuery(chordsId)) : null]);
    const texts = commentary?.content?.commentary?.texts, { content } = analysis, arrangement = content?.arrangement, score = content?.score, times = score?.times;
    // (in the variant chosen, and as it sounds: a capo is for the hands)
    const timeline = arrangement ? timelineOf(arrangement, content?.recording?.duration ?? null, { ...way, fingering: null }) : null;
    // (the chart that came is of the chords as they are written)
    const chart = way.variant ? null : content?.chart;
    return {
        has: hasView(analysis, null),
        words: content?.lyrics?.lines.some(line => line.start != null) ? content.lyrics : null,
        ireal: timeline ? (tone: number, alteration: NoteAlteration | null) => chart?.iReal ?? irealShown(pieceOf(timeline), about, tone, alteration) : null,
        musicXml: (tone: number, alteration: NoteAlteration | null) => movedScore(score!.musicXml, tone, alteration),
        /** The tabs of all its guitars and basses; `capo`: the page's, 0: none. */
        tabs: (tone: number, alteration: NoteAlteration | null, capo: number) => {
            const strung = stringParts(score!), ways = waysOf(arrangement ?? null);
            return tabsFile(movedScore(score!.musicXml, tone, alteration), strung, part => ({ tone, ways, times: score!.times, capo: capoFor(score!, part, strung[0]!.index, capo) }));
        },
        chords: timeline ? {
            json: (tone: number, alteration: NoteAlteration | null) => chordsJson(timeline, about, tone, alteration),
            musicXml: (tone: number, alteration: NoteAlteration | null) => movedScore(chordsScore(pieceOf(timeline), about).musicXml, tone, alteration),
            midi: (tone: number) => midi(chordsScore(pieceOf(timeline), about), ['Chords'], tone),
        } : null,
        told: texts ? (language: string | null) => toldIn(texts, language).markdown : null,
        midi: score && times ? (tone: number) => midi({ ...score, times }, scorePartNames(score.musicXml, name => name), tone) : null,
    };
}
