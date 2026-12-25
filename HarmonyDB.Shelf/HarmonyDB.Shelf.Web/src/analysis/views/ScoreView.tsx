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
import { scorePartNames, togglePart, usePartName } from '../partNames';
import { movedScore } from '../moved';
import { chordData, useChordsView } from '../../chords/view';
import { RepresentationSettings } from '../../lib/representations';
import { shareIn, timeIn } from '../head';
import { doubleSigns, freeTime, placeHarmonies, staffPlaces, teachEngraver, writeTabs } from './score/engraving';
import { placeOf, stopsOf, type Stop } from './score/places';

/** A chord's name read as it is. */
const asNamed = new RepresentationSettings();

// On paper (paper.ts) the score is drawn in parts a page of A4 holds, px.
const PAPER = { width: 700, height: 860 };

/** A bar's place, px; and where in it the music is at each of its moments (0 … 1 of its length). */
interface Box { left: number; top: number; width: number; height: number; stops: Stop[] }

/** A chord symbol's place, px; its name as written; the bar, and where in it the chord begins (0 … 1 of its length). */
interface ChordSymbol { left: number; top: number; width: number; height: number; name: string; bar: number; at: number }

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
/**
 * `hiddenParts`: the parts not shown, where the page has them chosen itself. `rewrite`: the score written otherwise before
 * it is drawn, bar for bar (tabs/tabs.ts).
 */
export default function ScoreView({ score, zoom, tone, excerpt, hiddenParts, rewrite }: { score: Score; zoom: number; tone: number; excerpt?: number; hiddenParts?: ReadonlySet<number>; rewrite?: (xml: string) => string }) {
    const { t } = useTranslation();
    const host = useRef<HTMLDivElement>(null);
    const osmd = useRef<OpenSheetMusicDisplay | null>(null);
    const partName = usePartName();
    const { alteration } = useChordsView();
    const names = useMemo(() => scorePartNames(score.musicXml, partName), [score, partName]);
    const [xml, setXml] = useState<string | null>(null);
    useEffect(() => {
        const named = namedScore(movedScore(score.musicXml, tone, alteration), names);
        setXml(rewrite ? rewrite(named) : named);
    }, [score, names, tone, alteration, rewrite]);
    const [chosen, setChosen] = useState<ReadonlySet<number>>(new Set());
    const hidden = hiddenParts ?? chosen;
    const [boxes, setBoxes] = useState<Box[]>([]);
    const [symbols, setSymbols] = useState<ChordSymbol[]>([]);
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
            // (the numbers of a tab stand on patches of it, over the strings)
            ...rewrite && { pageBackgroundColor: getComputedStyle(el).getPropertyValue('--surface').trim() },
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
        setSymbols(list.flatMap((staves, bar) => staves.flatMap(measure => (measure?.ParentStaff?.ParentInstrument?.Visible ? measure.staffEntries : []).flatMap(entry =>
            entry.graphicalChordContainers.filter(one => one.GetChordSymbolContainer.RootPitch).map((one): ChordSymbol => {
                const { AbsolutePosition: { x, y }, BorderLeft, BorderRight, BorderTop, BorderBottom } = one.GraphicalLabel.PositionAndShape;
                return {
                    left: (x + BorderLeft) * unit, top: (y + BorderTop) * unit, width: (BorderRight - BorderLeft) * unit, height: (BorderBottom - BorderTop) * unit,
                    name: one.GraphicalLabel.Label.text, bar, at: entry.relInMeasureTimestamp.RealValue / entry.parentMeasure.parentSourceMeasure.Duration.RealValue,
                };
            })))));
        // the line goes on over the bar line to the next bar's first note, while the row does
        setBoxes(placed.map((box, i) => {
            const next = placed[i + 1];
            return next?.stops.length && next.left > box.left ? { ...box, stops: [...box.stops.slice(0, -1), { at: 1, x: next.left + next.stops[0]!.x - box.left }] } : box;
        }));
    }, [hidden, zoom, paper, excerpt, rewrite]);

    useEffect(() => {
        const el = host.current;
        if (!el || xml === null) return;
        teachEngraver();
        setState('loading');
        // every bar drawn as a measure of its own (no rests of many bars gathered into one): measure i is bar i
        const engraver = new OpenSheetMusicDisplay(el, {
            autoResize: false, backend: 'svg', drawTitle: false, drawComposer: false, drawCredits: false, drawPartNames: true,
            autoGenerateMultipleRestMeasuresFromRestMeasures: false,
        });
        doubleSigns(engraver);
        // (the strings are for the tabs: not over the notes)
        engraver.EngravingRules.RenderStringNumbersClassical = false;
        if (rewrite) writeTabs(engraver);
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

    return (
        <div className="an-scorev">
            {!hiddenParts && names.length > 1 && excerpt === undefined && (
                <div className="chips">
                    {names.map((name, i) => <button type="button" key={i} className={hidden.has(i) ? 'chip' : 'chip on'} aria-pressed={!hidden.has(i)} onClick={() => setChosen(prev => togglePart(prev, i, names.length))}>{name}</button>)}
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
                {/* (data-recorded: the chord in the recording's key) */}
                {times && excerpt === undefined && symbols.map(({ name, bar, at, ...place }, i) => {
                    if (bar >= times.bars.length) return null;
                    const time = timeIn(times.bars[bar]!.beats, times.bars[bar + 1]?.beats[0] ?? times.end, at, times.bars[bar]!.timeSignature);
                    return <div key={i} className="an-ssymbol" style={place} data-at={time} data-chord={chordData(name, asNamed)} data-recorded={chordData(name, asNamed.with({ transpose: -tone }))} data-shown={name} onClick={() => analysisPlayer.playFrom(time)} />;
                })}
            </div>
        </div>
    );
}
