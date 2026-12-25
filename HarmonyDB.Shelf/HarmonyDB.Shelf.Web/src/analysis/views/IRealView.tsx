// The analysis as iReal Pro writes a chart (ireal.ts): sixteen cells a row, a cell to a beat, a part beginning a row
// under its section's mark, each chord in the cell of its beat, a slash where the chord before goes on; the meter where
// it changes, the key and the tempo where they change; the bar that sounds lit, a line going through its cells, a tap plays from a bar. A chord too
// wide for its cells is drawn narrower, step by step: its bass under it, its kind on two lines, its kind smaller, and
// only then its root smaller. It opens in the app: the analysis's own iReal Pro chart, or what is drawn here, written so.

import { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { NoteAlteration } from '../../lib/common/HarmonyDB.Common/NoteAlteration';
import { RepresentationSettings } from '../../lib/representations';
import { chordData, chordName, chordNameHtml, useChordsView } from '../../chords/view';
import { analysisPlayer, useAnalysisClock } from '../clock';
import { beatIn } from '../head';
import { barAt, type Piece } from '../piece';
import { useChangeWords } from '../marks';
import { cellPlace, chordPieces, irealBass, kindLines, rowsOf, writtenBars, type Entry, type WrittenBar } from './ireal';
import { irealText } from './irealText';

/** The piece as iReal Pro's text, in the key it is shown in: so many semitones from its own, in these signs. */
export function irealShown(piece: Piece, about: { title: string; artists: string[] }, transpose: number, alteration: NoteAlteration | null): string {
    // (the kinds of the chords as the analysis names them)
    const names = new RepresentationSettings({ transpose, alteration });
    return irealText(piece, { ...about, name: chord => chordName(chord, names) });
}

/** A section's mark: the intro "i", the others a letter each label, in the order the labels come; at its part's first bar. */
function marksOf(piece: Piece): Map<number, string> {
    const letters = new Map<string, string>(), marks = new Map<number, string>();
    piece.sections.forEach((section, i) => {
        const label = section.label ?? section.name;
        if (!letters.has(label)) letters.set(label, label === 'intro' ? 'i' : String.fromCharCode(65 + [...letters.values()].filter(l => l !== 'i').length));
        marks.set(i === 0 ? 0 : section.from, letters.get(label)!);
    });
    return marks;
}

// How a chord is drawn where it does not fit its cells, from the first to the narrowest: its bass under it, its kind on
// two lines, its kind smaller (`kind`, px), and only then its root smaller (`size`, px)
const FITS = [
    { stack: false, qstack: false, size: 17, kind: null }, { stack: true, qstack: false, size: 17, kind: null },
    { stack: true, qstack: true, size: 17, kind: null }, { stack: true, qstack: true, size: 17, kind: 12 },
    { stack: true, qstack: true, size: 15, kind: 11 }, { stack: true, qstack: true, size: 13, kind: 11 },
    { stack: true, qstack: true, size: 11, kind: 10 },
];
const GAP = 4;

/**
 * Every bar's cells on one line, each chord in its own: a chord may reach over the blank cells after it, up to the next
 * chord or the bar's end; one that does not fit so is drawn narrower, as far as it needs. Where even the narrowest does
 * not fit, the bar's chords stand side by side, each as wide as it is, and the bar is as wide as they need (an-irtight:
 * its row's other bars give it room, and where they cannot, the chart scrolls) — no name is ever cut. A bar made wider
 * narrows the others of its row: they are fitted again, until none more needs it.
 */
function fit(root: HTMLElement, zoom: number) {
    const bars = [...root.querySelectorAll<HTMLElement>('.an-ircells')];
    for (const row of bars) row.parentElement!.classList.remove('an-irtight');
    let fitting = bars;
    while (fitting.length) {
        const tight = fitBars(fitting, zoom);
        for (const row of tight) row.parentElement!.classList.add('an-irtight');
        fitting = tight.length ? bars.filter(row => !row.parentElement!.classList.contains('an-irtight')) : [];
    }
}

/**
 * The bars' chords drawn as wide as they fit in their cells; the bars where they do not. A step is drawn for all the
 * chords that need it and only then measured: the page is laid out once a step, not once a chord.
 */
function fitBars(bars: HTMLElement[], zoom: number): HTMLElement[] {
    const chords = bars.filter(row => row.clientWidth).flatMap(row => {
        const filled = [...row.children].filter((cell): cell is HTMLElement => !!cell.firstElementChild);
        return filled.map((cell, i) => ({ row, cell, next: filled[i + 1] }));
    });
    const fits = ({ row, cell, next }: typeof chords[number]) =>
        cell.firstElementChild!.getBoundingClientRect().right + GAP <= (next ? next.getBoundingClientRect().left : row.getBoundingClientRect().right + GAP);
    let left = chords;
    for (const step of FITS) {
        for (const { cell } of left) {
            cell.classList.toggle('an-irstack', step.stack);
            cell.classList.toggle('an-irqstack', step.qstack);
            cell.style.setProperty('--ir-size', `${step.size * zoom}px`);
            if (step.kind) cell.style.setProperty('--ir-kind', `${step.kind * zoom}px`);
            else cell.style.removeProperty('--ir-kind');
        }
        left = left.filter(chord => !fits(chord));
        if (!left.length) break;
    }
    return [...new Set(left.map(chord => chord.row))];
}

export function IRealView({ piece, link, title, artists, zoom }: { piece: Piece; link: string | null; title: string; artists: string[]; zoom: number }) {
    const { t } = useTranslation();
    const changeWords = useChangeWords();
    const view = useChordsView();
    const marks = useMemo(() => marksOf(piece), [piece]);
    const rows = useMemo(() => rowsOf(writtenBars(piece)), [piece]);
    // (the meter is drawn as iReal Pro draws it; the key and the tempo are said where they change)
    const changes = useMemo(() => new Map(piece.changes.filter(c => c.bar > 0 && (c.key !== undefined || c.bpm !== undefined)).map(c => [c.bar, { ...c, timeSignature: undefined }])), [piece]);

    const root = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const el = root.current;
        if (!el) return;
        fit(el, zoom);
        let width = el.clientWidth;
        const observer = new ResizeObserver(() => {
            if (el.clientWidth === width) return;
            width = el.clientWidth;
            fit(el, zoom);
        });
        observer.observe(el);
        return () => observer.disconnect();
    }, [rows, view, zoom]);

    const els = useRef<(HTMLButtonElement | null)[]>([]);
    const lit = useRef(-1);
    const onTime = useCallback((position: number) => {
        const b = barAt(piece, position);
        if (b !== lit.current) {
            els.current[lit.current]?.classList.remove('now');
            els.current[b]?.classList.add('now');
            lit.current = b;
        }
        const el = els.current[b];
        if (!el) return;
        // (the cells of a crowded bar are not of one width)
        const bar = piece.bars[b]!, lead = bar.lacks?.end === 'start' ? bar.lacks.beats : 0, whole = bar.beats.length + (bar.lacks?.beats ?? 0);
        const row = el.querySelector<HTMLElement>('.an-ircells')!, cells = [...row.children] as HTMLElement[];
        const at = cellPlace((lead + beatIn(bar.beats, bar.end, position)) / whole, bar.timeSignature, cells.length), k = Math.min(cells.length - 1, Math.floor(at));
        const from = cells[k]!.offsetLeft, to = cells[k + 1]?.offsetLeft ?? row.offsetLeft + row.offsetWidth;
        el.querySelector<HTMLElement>(':scope > .an-ghead')!.style.transform = `translateX(${from + (at - k) * (to - from)}px)`;
    }, [piece]);
    useAnalysisClock(onTime);

    const nameEl = (entry: Entry, bar: WrittenBar['bar']) => {
        if (!entry.chord) return <span className="an-irnc">{entry.name}</span>;
        const pieces = chordPieces(chordNameHtml(entry.name, view));
        const foreign = pieces.bass !== null && !irealBass(pieces.bass);
        return (
            <span className="an-irchord" data-at={bar.start} data-chord={chordData(entry.name, view)} data-shown={chordName(entry.name, view)}>
                <span dangerouslySetInnerHTML={{ __html: pieces.root }} />
                {pieces.kind && (
                    <span className="an-irkind">{kindLines(pieces.kind).map((line, i) => <span key={i} dangerouslySetInnerHTML={{ __html: line }} />)}</span>
                )}
                {pieces.bass !== null && (
                    <span className={foreign ? 'an-irbass an-irforeign' : 'an-irbass'} title={foreign ? t('analysis.ireal.foreign') : undefined}
                        dangerouslySetInnerHTML={{ __html: pieces.bass }} />
                )}
            </span>
        );
    };

    const barEl = (item: WrittenBar) => {
        const { bar, meter } = item, change = changes.get(bar.index);
        return (
            <button type="button" key={bar.index} ref={el => { els.current[bar.index] = el; }} className="an-irb" title={t('analysis.barN', { n: bar.number })}
                onClick={() => analysisPlayer.playFrom(bar.start)}>
                {marks.has(bar.index) && <span className="an-irm">{marks.get(bar.index)}</span>}
                {meter && <span className="an-irmeter"><span>{meter.top}</span><span>{meter.bottom}</span></span>}
                {change && <span className="an-irc">{changeWords(change, false, bar.tempo?.beatUnit).join(' ')}</span>}
                {item.left.length > 0 && <span className="an-irnote">{t('analysis.ireal.also', { chords: item.left.map(e => e.name).join(', ') })}</span>}
                {item.fermata && <span className="an-irf" title={t('analysis.fermata')}>𝄐</span>}
                <span className="an-ircells">
                    {item.cells.map((cell, i) => (
                        <span className="an-ircell" key={i}>
                            {cell === 'slash' ? <span className="an-irslash" title={t('analysis.ireal.held')}>/</span>
                                : cell && (cell.fermata
                                    ? <span className="an-irpair"><span className="an-irferm" title={t('analysis.fermata')}>𝄐</span>{nameEl(cell, bar)}</span>
                                    : nameEl(cell, bar))}
                        </span>
                    ))}
                </span>
                <span className="an-ghead" />
            </button>
        );
    };

    const app = useMemo(() => link ?? irealShown(piece, { title, artists }, view.transpose, view.alteration), [link, piece, title, artists, view]);

    const first = piece.changes[0];
    return (
        <div className="an-irv" ref={root}>
            <div className="an-irh">
                <b>{title}</b>
                <span>{artists.join(', ')}</span>
                {first && <i>{changeWords(first, true, piece.bars[0]?.tempo?.beatUnit).join(' · ')}</i>}
            </div>
            {rows.map((row, r) => (
                <div className="an-irr" key={r} style={{ gridTemplateColumns: row.widths.map(n => `minmax(min-content, ${n}fr)`).join(' ') }}>
                    {row.bars.map(barEl)}
                    {row.widths.slice(row.bars.length).map((_, i) => <span key={`blank${i}`} className="an-irblank" aria-hidden="true" />)}
                </div>
            ))}
            <p className="muted small an-irlink">
                {t('analysis.irealOpen')} <a href={app}>{t('analysis.irealOpenLink')}</a>
            </p>
        </div>
    );
}
