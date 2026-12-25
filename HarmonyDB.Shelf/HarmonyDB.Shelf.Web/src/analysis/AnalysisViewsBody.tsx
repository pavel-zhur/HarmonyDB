// The views of an analysis, as tabs above its chords: text with chords (the chord sheet, the song page's), the arrangement, chords on
// the time line with the waveform, the grid of bars, the lead sheet, iReal Pro, the band chart, the score, the notes. Each lights the
// chord and the bar that sound and plays from where it is tapped; each shows where the key, the meter or the tempo
// changes; the lit bar is kept in sight as the music goes (follow.ts). The player goes on as the tabs change. The tab chosen is kept in this browser.
// A piece without words has no text with chords (`sheet` null): its Text tab says so, and it opens on a view that has
// something to show.
//
// (Loaded when an analysis is opened, by AnalysisViews.tsx.)

import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { errorText } from '../api/errors';
import { Icon } from '../kit/Icon';
import { useChangeWords } from './marks';
import type { Piece } from './piece';
import { useAnalysisPiece } from './useAnalysisPiece';
import { useFollowLit } from './follow';
import { analysisPlayer, useAnotherPlays } from './clock';
import { useChordsView } from '../chords/view';
import { AnalysisView, hasView, useViewSound, viewNames, type ViewName } from './AnalysisView';
import './analysis.css';

const tabKey = 'shelf.analysis.view';

function storedTab(): ViewName | null {
    try {
        return localStorage.getItem(tabKey) as ViewName | null;
    } catch {
        return null;
    }
}

export function AnalysisViewsBody({ chordsId, sheet, share, edit = null }: { chordsId: string; sheet: ReactNode | null; share?: string | null; edit?: string | null }) {
    const { t } = useTranslation();
    const { analysis, piece } = useAnalysisPiece(chordsId, share);
    // the tab chosen on this page; until then the one kept in this browser, when it has something to show
    const [tab, setTab] = useState<ViewName | null>(null);
    const body = useRef<HTMLDivElement>(null);
    const content = analysis.data?.content;
    const has = hasView(analysis.data ?? null, piece);
    const showing = (name: ViewName | null): name is ViewName => name !== null && has[name] && (name !== 'text' || sheet !== null);
    const kept = storedTab();
    const shown: ViewName = tab !== null && has[tab] ? tab
        : showing(kept) ? kept
        : viewNames.find(showing) ?? 'text';
    useViewSound(shown);
    useFollowLit(body, shown);
    // the score and the notes are drawn in the key the chords are shown in
    const { transpose } = useChordsView();
    const choose = (name: ViewName) => {
        setTab(name);
        try {
            localStorage.setItem(tabKey, name);
        } catch {
            // kept until the page closes
        }
    };
    const tabs = viewNames.filter(name => has[name]);
    return (
        <div className="an-aviews">
            {piece && <AnalysisHint piece={piece} edit={edit} />}
            {piece && <AnotherPlays chordsId={chordsId} />}
            <div className="an-rtabs" role="tablist">
                {tabs.map(name => (
                    <button type="button" key={name} role="tab" aria-selected={name === shown} className={name === shown ? 'on' : ''} onClick={() => choose(name)}>
                        {t(`analysis.views.${name}`)}
                    </button>
                ))}
            </div>
            <div className="an-vbody" ref={body}>
                {analysis.isError && <p className="failed">{errorText(analysis.error)}</p>}
                {shown === 'text' && (sheet ?? (analysis.isPending ? <p className="loading">{t('common.loading')}</p> : <p className="muted">{t('song.chords.noSheet')}</p>))}
                {shown !== 'text' && piece && analysis.data && <AnalysisView name={shown} analysis={analysis.data} piece={piece} chordsId={chordsId} share={share} tone={transpose} />}
            </div>
        </div>
    );
}

/** Another recording of the song plays: the views light nothing — said, with the way back to the analysed one. */
function AnotherPlays({ chordsId }: { chordsId: string }) {
    const { t } = useTranslation();
    if (!useAnotherPlays()) return null;
    return (
        <p className="an-hint">
            <Icon name="phones" />
            <span>
                {t('analysis.another')}{' '}
                <button type="button" className="lnk" onClick={() => analysisPlayer.back(chordsId)}>{t('analysis.backToAnalysed')}</button>
            </span>
        </p>
    );
}

/**
 * What the analysis is, in one line (the mock-up's): ours, of this recording; its key (and where it goes), meter and
 * tempo; and, wrong somewhere, "fix it by hand" — its chords copied into the editor as the person's own chords, no
 * longer tied to the time. (`edit`: the editor's address; none: no such line, as on the public page.)
 */
function AnalysisHint({ piece, edit }: { piece: Piece; edit: string | null }) {
    const { t } = useTranslation();
    const changeWords = useChangeWords();
    const first = piece.changes[0];
    const keys = piece.changes.map(c => c.key).filter((k): k is string => !!k);
    const facts = first ? changeWords(first, true, piece.bars[0]?.tempo?.beatUnit) : [];
    const later = keys.length > 1 ? changeWords({ ...first!, key: keys[keys.length - 1], timeSignature: undefined, bpm: undefined }, false) : [];
    return (
        <p className="an-hint">
            <Icon name="ai" />
            <span>
                {t('analysis.hint.ours')} {[...facts, ...later].join(' · ')}.
                {edit && <> {t('analysis.hint.wrong')} <Link className="lnk" to={edit}>{t('analysis.hint.fix')}</Link>{t('analysis.hint.fixAfter')}</>}
            </span>
        </p>
    );
}
