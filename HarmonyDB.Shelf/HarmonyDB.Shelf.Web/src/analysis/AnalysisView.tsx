// One view of an analysis, by its name: the arrangement, the chords on the time line, the grid of bars, the lead sheet, iReal Pro, the band
// chart, the score, the tabs, the notes. (The text with chords is the page's own: it is there before the analysis.) An open view
// tells the player what it sounds as.
//
//   <AnalysisView name="grid" analysis={…} piece={…} chordsId={…} zoom={1.2} />    zoom: how large it is drawn, 1 by default;
//                                                                         the time line and the notes have a zoom of their own
//                                                                         tone={1}: semitones from the recording's key, for
//                                                                         the score and the notes (the names of the chords
//                                                                         are as the chords' view says: chords/view.tsx)
//                                                                         way={…}: how the arrangement is read, where
//                                                                         the page has it chosen itself (Ways.tsx):
//                                                                         the piece is given read so
//                                                                         writing="notes", hiddenParts={…}: the lead sheet's
//                                                                         and the score's own, likewise
//   hasView(analysis, piece)     which views the analysis has something for

import { Component, lazy, Suspense, useEffect, useMemo, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { useAnalysis } from '../data/analysis';
import { player, usePlayer, type ViewRow } from '../player/controller';
import type { Piece } from './piece';
import { movedNotes } from './moved';
import { useOnPaper } from './paper';
import { TimeView } from './views/TimeView';
import { TimePaper } from './views/TimePaper';
import { GridView } from './views/GridView';
import { IRealView } from './views/IRealView';
import { BandView } from './views/BandView';
import { bandChartOf } from './views/band';
import { stringParts } from './views/tabs/tabs';
import type { PageCapo, PagePart } from './views/tabs/TabsView';
import type { Way } from './views/arrangement/wayOf';
import type { Writing } from './views/lead/layout';
import './analysis.css';

// the larger views (the score's engraver, the lead sheet with its music font, the notes) are loaded when their tab is
// opened
const ScoreView = lazy(() => import('./views/ScoreView'));
const TabsView = lazy(() => import('./views/tabs/TabsView'));
const ArrangementView = lazy(() => import('./views/arrangement/ArrangementView').then(m => ({ default: m.ArrangementView })));
const LeadView = lazy(() => import('./views/lead/LeadView').then(m => ({ default: m.LeadView })));
const NotesView = lazy(() => import('./views/roll/NotesView').then(m => ({ default: m.NotesView })));

/** A view that fails (the score's engraver not loaded, a drawing that breaks): a line in its place, not the page gone. */
class ViewBoundary extends Component<{ failed: ReactNode; children: ReactNode }, { failed: boolean }> {
    override state = { failed: false };

    static getDerivedStateFromError() {
        return { failed: true };
    }

    override render() {
        return this.state.failed ? this.props.failed : this.props.children;
    }
}

export const viewNames = ['text', 'arrangement', 'lead', 'time', 'grid', 'ireal', 'band', 'score', 'tabs', 'notes'] as const;
export type ViewName = typeof viewNames[number];
type Analysis = NonNullable<ReturnType<typeof useAnalysis>['data']>;

export function hasView(analysis: Analysis | null, piece: Piece | null): Record<ViewName, boolean> {
    const content = analysis?.content, bars = !!piece?.bars.length;
    return {
        text: true, arrangement: !!content?.arrangement, time: !!piece, grid: bars, lead: bars, ireal: bars,
        band: bars, score: !!content?.score, tabs: !!content?.score && stringParts(content.score).length > 0, notes: !!content?.notes?.parts.length,
    };
}

/** What each view sounds as, when the views' sound is on. */
const rows: Partial<Record<ViewName, ViewRow>> = { score: 'score', tabs: 'score', notes: 'notes' };

/** The open view, told to the player as it is opened (or once its sound can be): it sounds, in place of the last one. */
export function useViewSound(name: ViewName): void {
    const { voices } = usePlayer();
    const row = rows[name] ?? 'chords', can = row === 'chords' || voices[row];
    useEffect(() => { if (can) player.setView(row); }, [name, row, can]);
}

export function AnalysisView({ name, analysis, piece, chordsId, share, zoom = 1, tone = 0, way, writing, hiddenParts, pageCapo, pagePart }: {
    name: Exclude<ViewName, 'text'>; analysis: Analysis; piece: Piece; chordsId: string; share?: string | null; zoom?: number; tone?: number; way?: Way; writing?: Writing; hiddenParts?: ReadonlySet<number>; pageCapo?: PageCapo; pagePart?: PagePart;
}) {
    const { t } = useTranslation();
    const { content, header } = analysis, paper = useOnPaper();
    const notes = useMemo(() => content?.notes && movedNotes(content.notes, tone), [content, tone]);
    // (the charts that came are of the chords as they are written)
    const chart = way && (way.variant || way.fingering) ? null : content?.chart;
    const band = useMemo(() => chart?.bandChart ?? bandChartOf(piece), [chart, piece]);
    return (
        <ViewBoundary key={name} failed={<p className="failed">{t('analysis.viewFailed')}</p>}>
            <Suspense fallback={<p className="loading">{t('common.loading')}</p>}>
                <div className="an-view" style={{ '--z': zoom } as CSSProperties}>
                    {name === 'time' && (paper ? <TimePaper piece={piece} /> : <TimeView piece={piece} />)}
                    {name === 'arrangement' && content?.arrangement && <ArrangementView arrangement={content.arrangement} zoom={zoom} way={way} />}
                    {name === 'grid' && <GridView piece={piece} zoom={zoom} />}
                    {name === 'lead' && <LeadView piece={piece} lyrics={content?.lyrics ?? null} arrangement={content?.arrangement ?? null} zoom={zoom} writing={writing} />}
                    {name === 'ireal' && <IRealView piece={piece} link={chart?.iReal ?? null} title={header?.title ?? ''} artists={header?.artists ?? []} zoom={zoom} />}
                    {name === 'band' && <BandView chart={band} zoom={zoom} />}
                    {name === 'score' && content?.score && <ScoreView score={content.score} zoom={zoom} tone={tone} hiddenParts={hiddenParts} />}
                    {name === 'tabs' && content?.score && <TabsView score={content.score} arrangement={content.arrangement ?? null} zoom={zoom} tone={tone} pageCapo={pageCapo} pagePart={pagePart} />}
                    {name === 'notes' && notes && <NotesView notes={notes} tone={tone} piece={piece} chordsId={chordsId} share={share} />}
                </div>
            </Suspense>
        </ViewBoundary>
    );
}
