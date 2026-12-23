// The score (MusicXML), engraved: its parts chosen to show (all at first), the bar that sounds lit by the score's
// own times on the recording, a line going through its notes, a tap on a bar plays from there. A score without times is drawn only, and says so.
// Chord symbols are written as the score writes them, no chord (N.C.) among them, a chord symbol written with an offset
// stands at its own time, and a free time has no time signature (score/engraving.ts).

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { OpenSheetMusicDisplay } from 'opensheetmusicdisplay';
import type { Score } from '../../data/analysis';
import { analysisPlayer, useAnalysisClock } from '../clock';
import { useThemeChange } from '../redraw';
import { useOnPaper } from '../paper';
import { scorePartNames, usePartName } from '../partNames';
import { movedScore } from '../moved';
import { useChordsView } from '../../chords/view';
import { shareIn } from '../head';
import { doubleSigns, freeTime, placeHarmonies, staffPlaces, teachEngraver } from './score/engraving';
import { placeOf, stopsOf, type Stop } from './score/places';

// On paper (paper.ts) the score is drawn in parts a page of A4 holds, px.
const PAPER = { width: 700, height: 860 };

/** A bar's place, px; and where in it the music is at each of its moments (0 … 1 of its length). */
interface Box { left: number; top: number; width: number; height: number; stops: Stop[] }

/** The score with its parts named as the person reads them (partNames.ts): in the part list, and so as the engraving writes them. */
function namedScore(xml: string, names: readonly string[]): string {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    [...doc.querySelectorAll('part-list > score-part')].forEach((part, i) => {
        const el = part.querySelector('part-name');
        if (el) el.textContent = names[i]!;
        part.querySelector('part-abbreviation')?.remove();     // (an English short name would stay on later rows)
    });
    return new XMLSerializer().serializeToString(doc);
}

/**
 * `tone`: semitones from the recording's key it is written in. `excerpt`: it is a few bars standing in a text, the first of
 * this number: no parts to choose from, and nothing said of its times.
 */
export default function ScoreView({ score, zoom, tone, excerpt }: { score: Score; zoom: number; tone: number; excerpt?: number }) {
    const { t } = useTranslation();
    const host = useRef<HTMLDivElement>(null);
    const osmd = useRef<OpenSheetMusicDisplay | null>(null);
    const partName = usePartName();
    const { alteration } = useChordsView();
    const names = useMemo(() => scorePartNames(score.musicXml, partName), [score, partName]);
    const xml = useMemo(() => namedScore(movedScore(score.musicXml, tone, alteration), names), [score, names, tone, alteration]);
    const [hidden, setHidden] = useState<ReadonlySet<number>>(new Set());
    const [boxes, setBoxes] = useState<Box[]>([]);
    const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
    // counts the scores loaded: one that takes another's place is engraved too
    const [loads, setLoads] = useState(0);
    const times = score.times, paper = useOnPaper();

    // engraved anew when other parts are chosen, and when the width changes
    const engrave = useCallback(() => {
        const engraver = osmd.current, el = host.current;
        if (!engraver || !el) return;
        engraver.Sheet.Instruments.forEach((instrument, i) => { instrument.Visible = !hidden.has(i); });
        // in the theme's ink; smaller on a narrow screen and on paper, so that a row holds more than a bar
        const ink = getComputedStyle(el).getPropertyValue('--ink').trim();
        engraver.setOptions({
            defaultColorMusic: ink, defaultColorNotehead: ink, defaultColorStem: ink, defaultColorRest: ink, defaultColorLabel: ink, defaultColorTitle: ink,
        });
        if (paper && excerpt === undefined) engraver.setCustomPageFormat(PAPER.width, PAPER.height);
        else engraver.setPageFormat('Endless');
        engraver.Zoom = (paper || el.clientWidth < 600 ? 0.62 : 0.9) * zoom;
        engraver.render();
        // where each bar stands: the measures of every staff shown, together
        const unit = 10 * engraver.Zoom, list = engraver.GraphicSheet.MeasureList;
        const placed = list.map((staves): Box => {
            // (the measures of the parts not shown are in the list too, not laid out)
            const drawn = staves.filter(m => m?.PositionAndShape && m.ParentStaff?.ParentInstrument?.Visible && m.PositionAndShape.Size.width > 0);
            if (!drawn.length) return { left: 0, top: 0, width: 0, height: 0, stops: [] };
            // across its staves: from the top line of the first to the bottom line of the last (a staff is 4 units high)
            const first = drawn[0]!.PositionAndShape;
            const top = Math.min(...drawn.map(m => m!.PositionAndShape.AbsolutePosition.y));
            const bottom = Math.max(...drawn.map(m => m!.PositionAndShape.AbsolutePosition.y)) + 4;
            const length = drawn[0]!.parentSourceMeasure.Duration.RealValue;
            const stops = stopsOf(drawn.map(staffPlaces), length, drawn[0]!.beginInstructionsWidth, first.Size.width).map(({ at, x }) => ({ at: at / length, x: x * unit }));
            return { left: first.AbsolutePosition.x * unit, top: (top - 2) * unit, width: first.Size.width * unit, height: (bottom - top + 4) * unit, stops };
        });
        // the line goes on over the bar line to the next bar's first note, while the row does
        setBoxes(placed.map((box, i) => {
            const next = placed[i + 1];
            return next?.stops.length && next.left > box.left ? { ...box, stops: [...box.stops.slice(0, -1), { at: 1, x: next.left + next.stops[0]!.x - box.left }] } : box;
        }));
    }, [hidden, zoom, paper, excerpt]);

    useEffect(() => {
        const el = host.current;
        if (!el) return;
        teachEngraver();
        setState('loading');
        // every bar drawn as a measure of its own (no rests of many bars gathered into one): measure i is bar i
        const engraver = new OpenSheetMusicDisplay(el, {
            autoResize: false, backend: 'svg', drawTitle: false, drawComposer: false, drawCredits: false, drawPartNames: true,
            autoGenerateMultipleRestMeasuresFromRestMeasures: false,
        });
        doubleSigns(engraver);
        osmd.current = engraver;
        let alive = true;
        engraver.load(xml).then(() => {
            if (!alive) return;
            freeTime(engraver, xml);
            // (OSMD makes its engraving as it loads a score: made again with the chord symbols at their times)
            if (placeHarmonies(engraver, xml)) engraver.updateGraphic();
            setLoads(count => count + 1);
            setState('ready');
        }).catch(() => alive && setState('failed'));
        return () => {
            alive = false;
            engraver.clear();
            // (it empties its sheet and leaves it standing)
            el.replaceChildren();
            osmd.current = null;
        };
    }, [xml]);

    useEffect(() => {
        if (state !== 'ready') return;
        engrave();
        const el = host.current!;
        let width = el.clientWidth, still: ReturnType<typeof setTimeout> | undefined;
        // (engraving takes long: once the width has stood still)
        const observer = new ResizeObserver(() => {
            clearTimeout(still);
            still = setTimeout(() => {
                if (Math.abs(el.clientWidth - width) < 24) return;
                width = el.clientWidth;
                engrave();
            }, 150);
        });
        observer.observe(el);
        return () => {
            clearTimeout(still);
            observer.disconnect();
        };
    }, [state, loads, engrave]);
    useThemeChange(useCallback(() => { if (state === 'ready') engrave(); }, [state, engrave]));

    // the bar that sounds, by the score's times
    const marks = useRef<(HTMLDivElement | null)[]>([]);
    const lit = useRef(-1);
    const onTime = useCallback((position: number) => {
        if (!times) return;
        const bars = times.bars;
        let b = -1;
        if (bars.length && position >= bars[0]!.beats[0]! - 0.001 && position < times.end) {
            b = 0;
            while (b + 1 < bars.length && bars[b + 1]!.beats[0]! <= position + 0.001) b++;
        }
        if (b !== lit.current) {
            marks.current[lit.current]?.classList.remove('now');
            marks.current[b]?.classList.add('now');
            lit.current = b;
        }
        const head = marks.current[b]?.firstElementChild as HTMLElement | null | undefined, stops = boxes[b]?.stops;
        if (!head || !stops?.length) return;
        const share = shareIn(bars[b]!.beats, bars[b + 1]?.beats[0] ?? times.end, position, bars[b]!.timeSignature);
        head.style.transform = `translateX(${(share < 1 ? placeOf(stops, share) : stops.at(-1)!.x) - 1}px)`;
    }, [times, boxes]);
    // (the bars drawn anew: the one that sounds is lit in them again)
    useEffect(() => {
        marks.current[lit.current]?.classList.remove('now');
        lit.current = -1;
    }, [boxes]);
    useAnalysisClock(onTime);

    // (one part at least stays)
    const toggle = (i: number) => setHidden(prev => {
        const next = new Set(prev);
        if (next.has(i)) next.delete(i);
        else if (next.size < names.length - 1) next.add(i);
        return next;
    });

    return (
        <div className="an-scorev">
            {names.length > 1 && excerpt === undefined && (
                <div className="chips">
                    {names.map((name, i) => <button type="button" key={i} className={hidden.has(i) ? 'chip' : 'chip on'} aria-pressed={!hidden.has(i)} onClick={() => toggle(i)}>{name}</button>)}
                </div>
            )}
            {!times && excerpt === undefined && <p className="muted small">{t('analysis.scoreNoTimes')}</p>}
            {state === 'loading' && <p className="loading">{t('common.loading')}</p>}
            {state === 'failed' && <p className="failed">{t('analysis.scoreFailed')}</p>}
            <div className="an-scorebox">
                <div ref={host} className="an-scorehost" />
                {times && boxes.map((box, i) => (i < times.bars.length && box.width > 0 ? (
                    <div key={i} ref={el => { marks.current[i] = el; }} className="an-smeasure" role="button" tabIndex={-1} title={t('analysis.barN', { n: i + (excerpt ?? 1) })}
                        style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
                        onClick={() => analysisPlayer.playFrom(times.bars[i]!.beats[0]!)}><span className="an-ghead" /></div>
                ) : null))}
            </div>
        </div>
    );
}
