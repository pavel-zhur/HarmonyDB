// The band chart: the song as players read it from a page — its parts down the left, beside each its bars, four to a
// group, each with its chords and what is said to the players over it. Bars that a part plays over again at once are
// written once, with how many times. The part and the bar that sound are lit, a line going through the bar, and which
// time it is said; a tap on a bar plays from there, on a part's name from its start.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Schemas } from '../../api/client';
import { analysisPlayer, useAnalysisClock } from '../clock';
import { ChordLabel } from '../marks';
import { useChordsView } from '../../chords/view';

type Chart = Schemas['SourceV2BandChart'];
type Bar = Schemas['SourceV2BandChartBar'];

/** Bars written together: every time they are played, bar by bar. */
interface Passage { times: Bar[][] }

const says = (bar: Bar) => JSON.stringify([bar.chords.map(chord => [chord.kind, chord.name]), bar.note ?? null]);

/** A part's bars, those played over again at once written once: 4 or 8 bars, from a group's beginning. */
function passagesOf(bars: Bar[]): Passage[] {
    const written = bars.map(says), out: Passage[] = [];
    let plain: Bar[] = [];
    const flush = () => {
        if (plain.length) out.push({ times: [plain] });
        plain = [];
    };
    for (let i = 0; i < bars.length;) {
        const length = plain.length % 4 === 0 && [4, 8].find(n => i + 2 * n <= bars.length && written.slice(i, i + n).every((one, k) => one === written[i + n + k]));
        if (!length) {
            plain.push(bars[i++]!);
            continue;
        }
        flush();
        const times = [bars.slice(i, i + length)];
        for (i += length; i + length <= bars.length && written.slice(i, i + length).every((one, k) => one === says(times[0]![k]!)); i += length) times.push(bars.slice(i, i + length));
        out.push({ times });
    }
    flush();
    return out;
}

interface Place { part: number; passage: number; bar: number; time: number }

export function BandView({ chart, zoom }: { chart: Chart; zoom: number }) {
    const parts = useMemo(() => chart.parts.map(part => ({ ...part, passages: passagesOf(part.bars) })), [chart]);
    const played = useMemo(() => parts.flatMap((part, p) => part.passages.flatMap((passage, g) => passage.times.flatMap((bars, time) =>
        bars.map((bar, b) => ({ start: bar.start, end: bar.end, place: { part: p, passage: g, bar: b, time } as Place }))))), [parts]);

    // eight bars in a row where there is room, else four, or two
    const box = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(0);
    useEffect(() => {
        const el = box.current;
        if (!el) return;
        const observer = new ResizeObserver(() => setWidth(el.clientWidth));
        observer.observe(el);
        return () => observer.disconnect();
    }, []);
    const room = (width || 700) / zoom, inRow = room >= 860 ? 8 : room >= 330 ? 4 : 2;

    // a bar whose chords have no room is written smaller
    const view = useChordsView();
    useLayoutEffect(() => {
        const bars = [...box.current!.querySelectorAll<HTMLElement>('.an-bbar')];
        for (const bar of bars) bar.style.removeProperty('--fit');
        const fits = bars.map(bar => {
            const names = [...bar.children].filter(one => !one.matches('.an-bnote, .an-ghead'));
            return bar.clientWidth / names.reduce((sum, one) => sum + one.getBoundingClientRect().width + 6, 8);
        });
        bars.forEach((bar, i) => { if (fits[i]! < 1) bar.style.setProperty('--fit', String(Math.max(0.5, fits[i]!))); });
    }, [parts, inRow, width, zoom, view]);

    const [now, setNow] = useState(-1);
    // the line through it: it stands in the bar that sounds, once that is drawn
    const head = useRef<HTMLElement | null>(null), gone = useRef(0);
    const placeHead = useCallback((el: HTMLElement | null) => {
        head.current = el;
        if (el) el.style.left = `${gone.current * 100}%`;
    }, []);
    useAnalysisClock(useCallback((position: number) => {
        const i = played.findIndex(one => position >= one.start && position < one.end), bar = played[i];
        if (bar) gone.current = (position - bar.start) / (bar.end - bar.start);
        setNow(i);
        // (at a bar's first moment the line drawn is still the one before's)
        if (head.current?.dataset.played === String(i)) placeHead(head.current);
    }, [played, placeHead]));
    const place = played[now]?.place;

    return (
        <div className="an-bandv" ref={box} style={{ ['--bars' as string]: inRow }}>
            {parts.map((part, p) => (
                <div className={`an-bpart an-bpart-${part.label ?? 'other'}${place?.part === p ? ' now' : ''}`} key={p}>
                    <button type="button" className="an-bname" onClick={() => part.bars[0] && analysisPlayer.playFrom(part.bars[0].start)}>{part.name}</button>
                    <div>
                        {part.passages.map((passage, g) => {
                            const here = place?.part === p && place.passage === g ? place : null;
                            return (
                                <div className="an-bbody" key={g}>
                                    <div className="an-bbars">
                                        {passage.times[0]!.map((bar, b) => (
                                            <button type="button" key={b} className={`an-bbar${b % 4 === 3 ? ' group' : ''}${here?.bar === b ? ' now' : ''}`}
                                                onClick={() => analysisPlayer.playFrom(passage.times[here?.time ?? 0]![b]!.start)}>
                                                {bar.note && <span className="an-bnote" title={bar.note}>{bar.note}</span>}
                                                {bar.chords.map((chord, i) => (chord.name ? <ChordLabel key={i} name={chord.name} /> : <span key={i}>{chord.kind === 'stop' ? 'X' : 'N.C.'}</span>))}
                                                {here?.bar === b && <span className="an-ghead" key={now} data-played={now} ref={placeHead} />}
                                            </button>
                                        ))}
                                    </div>
                                    {passage.times.length > 1 && <span className="an-btimes">{here ? `${here.time + 1}/${passage.times.length}` : `×${passage.times.length}`}</span>}
                                </div>
                            );
                        })}
                    </div>
                </div>
            ))}
        </div>
    );
}
