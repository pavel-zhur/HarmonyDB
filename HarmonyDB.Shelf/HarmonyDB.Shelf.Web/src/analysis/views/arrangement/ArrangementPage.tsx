// The page of an arrangement: its words by their syllables with the chords over them, the names of its parts, what
// changes and the maker's own words, as the maker laid them out; the chords of the variant chosen, taken the way chosen.
// The syllable and the chord that sound are lit (of two voices, both), and a tap on any of them is told: the page itself knows no
// player (ArrangementView.tsx has it), and is drawn on a server too. What needs a word of explanation — a chord or a word that
// is not certain, a chord that still sounds, a change, the line over two voices — tells it at a tap.
//
//   read.ts     the page's lines, every thing with its time
//   layout.ts   the lines on rows of the page's width: where each chord stands, where the words part for it
//
//   <ArrangementPage arrangement={…} way={…} zoom={1.2} onPress={thing => …} Following={Following} />
//       columns     how wide it is till it is measured, in letters: for a server; none: it is not drawn till then
//       onPress     a tapped thing with its time (data-t), of a chord also data-chord, data-shown, data-pitches
//       Following   a component that tells `onTime` what sounds now, seconds; −1: nothing

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { chordData, chordName, chordNameHtml, useChordsView } from '../../../chords/view';
import { Popover } from '../../../kit/Popover';
import { NodeMark, SheetKey } from '../../../lib/representations';
import { shownKey, tempoMark } from '../../marks';
import { useRedraw } from '../../redraw';
import { Beamed, Facts, Meter, type Fact } from './Facts';
import { layoutPage, type Fly, type Run } from './layout';
import { pitchOf, readPage, type Arrangement, type ChangeItem, type Item, type SectionItem, type SyllableItem, type TextItem, type Unit } from './read';
import { chosen, type Way } from './wayOf';
import './arrangement.css';

/** A chord this much before its time is already the one that sounds, seconds. */
const EARLY = 0.02;
/** A degree's size against the words', and the room around a change, in columns. */
const DEGREE = 0.62, ROOM = 1;
/** The room of a key's signature: of its staff alone, and of each sign on it. */
const STAFF = 2.2, SIGN = 0.7;

export function ArrangementPage({ arrangement, zoom, way, columns: atFirst = 0, onPress, Following }: {
    arrangement: Arrangement; zoom: number; way: Way; columns?: number; onPress: (thing: Element) => void; Following?: ComponentType<{ onTime: (position: number) => void }>;
}) {
    const { t } = useTranslation();
    const view = useChordsView();
    const { variant, fingering } = chosen(arrangement, way);

    const box = useRef<HTMLDivElement>(null);
    const [columns, setColumns] = useState(atFirst);
    const measure = useCallback(() => {
        const el = box.current, probe = el?.querySelector('.ar-probe');
        if (el && probe) setColumns(Math.max(12, Math.floor(el.clientWidth / (probe.getBoundingClientRect().width / 20))));
    }, []);
    useRedraw(box, measure);
    useLayoutEffect(measure, [measure, zoom]);
    // (its letters may come after it)
    useEffect(() => {
        document.fonts.addEventListener('loadingdone', measure);
        return () => document.fonts.removeEventListener('loadingdone', measure);
    }, [measure]);

    /** The chords' settings behind a capo: named as they are taken. */
    const behind = useCallback((capo: number) => (capo ? view.with({ transpose: ((view.transpose - capo) % 12 + 18) % 12 - 6 }) : view), [view]);

    /** What changes: `short` on the page, after the key's signature on its `staff`; `told` at a tap. */
    const changeWords = useCallback((change: ChangeItem): { short: string[]; told: Fact[]; staff: { html: string; columns: number } | null } => {
        const short: string[] = [], told: Fact[] = [];
        let staff: { html: string; columns: number } | null = null;
        const say = (written: string, words: string, value?: ReactNode) => {
            short.push(written);
            told.push({ value, words });
        };
        if (change.key) {
            const key = shownKey(change.key, behind(change.behind));
            say(key, t('analysis.page.keySaid'), key);
            const parsed = SheetKey.parse(key), html = NodeMark.signatureHtml(parsed);
            if (html) staff = { html, columns: STAFF + SIGN * Math.abs(parsed.signature) };
        } else if (change.key !== undefined) say(t('analysis.noKey'), t('analysis.noKey'));
        if (change.meter === 'free') say(t('analysis.free'), t('analysis.free'));
        else if (change.meter) say(change.meter, t('analysis.page.meterSaid'), <Meter of={change.meter} />);
        if (change.tempo) {
            const tempo = tempoMark(Math.round(change.tempo.bpm), change.tempo.beatUnit);
            say(tempo, t('analysis.page.tempoSaid'), tempo);
        }
        if (change.swing) say(t(`analysis.page.swing.${change.swing}`), t(`analysis.page.swing.${change.swing}Said`), <Beamed beams={change.swing === 'sixteenths' ? 2 : 1} />);
        if (change.gradual) say(t(`analysis.page.${change.gradual}`), t(`analysis.page.${change.gradual}Said`), <i>{t(`analysis.page.${change.gradual}`)}</i>);
        if (change.fade) say(t('analysis.page.fade'), t('analysis.page.fadeSaid'));
        if (change.capo) say(t('analysis.page.capo', { fret: change.capo }), t('analysis.page.capoSaid'), change.capo);
        else if (change.capo !== null) say(t('analysis.page.noCapo'), t('analysis.page.noCapo'));
        return { short, told, staff };
    }, [behind, t]);

    const shownChord = useCallback((item: Extract<Item, { kind: 'chord' }>) => {
        const mark = item.unsure ? '?' : '';
        if (item.silent) return { text: item.name, html: item.name, degree: null };
        const own = behind(item.capo);
        return { text: chordName(item.name, own) + mark, html: chordNameHtml(item.name, own) + mark, degree: view.showDegrees && item.degree ? item.degree.replace(/ \/ /g, '/') : null };
    }, [behind, view]);

    const lines = useMemo(() => readPage(arrangement, variant, fingering), [arrangement, variant, fingering]);
    const rows = useMemo(() => {
        const span = (item: Item): number => {
            if (item.kind === 'text') return Array.from(item.text.trim()).length;
            if (item.kind === 'change') {
                const { short, staff } = changeWords(item);
                return Math.ceil(short.join(' · ').length + ROOM + (staff ? staff.columns : 0));
            }
            const { text, degree } = shownChord(item);
            return Array.from(text).length + (degree ? Math.ceil(degree.length * DEGREE + 0.3) : 0);
        };
        return columns ? layoutPage(lines, { columns, span }) : [];
    }, [lines, columns, changeWords, shownChord]);

    // ---- what sounds
    const lit = useRef<{ rows: unknown; syllables: { el: Element; start: number; end: number }[]; chords: { el: Element; start: number }[]; on: Set<Element>; row: Element | null }>({ rows: null, syllables: [], chords: [], on: new Set(), row: null });
    const onTime = useCallback((position: number) => {
        const el = box.current, now = lit.current;
        if (!el) return;
        if (now.rows !== rows) {
            now.rows = rows;
            for (const one of now.on) one.classList.remove('now');
            now.syllables = [...el.querySelectorAll('.ar-syllable[data-t]')].map(one => ({ el: one, start: Number(one.getAttribute('data-t')), end: Number(one.getAttribute('data-e')) }));
            now.chords = [...el.querySelectorAll('.ar-chord[data-t]')].map(one => ({ el: one, start: Number(one.getAttribute('data-t')) })).sort((a, b) => a.start - b.start);
            now.on = new Set();
            now.row = null;
        }
        const on = new Set<Element>();
        let row: Element | null = null;
        if (position >= 0) {
            const chord = now.chords.filter(one => one.start <= position + EARLY).pop();
            if (chord) on.add(chord.el);
            for (const one of now.syllables) if (position >= one.start && position < one.end) { on.add(one.el); row = one.el.closest('.ar-row'); }
            row ??= chord?.el.closest('.ar-row') ?? null;
        }
        for (const one of now.on) if (!on.has(one)) one.classList.remove('now');
        for (const one of on) if (!now.on.has(one)) one.classList.add('now');
        if (row !== now.row) {
            now.row?.classList.remove('now');
            row?.classList.add('now');
            now.row = row;
        }
        now.on = on;
    }, [rows]);

    const press = (target: EventTarget) => {
        const timed = target instanceof Element ? target.closest('[data-t]') : null;
        if (timed) onPress(timed);
    };
    const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
        if ((event.key !== 'Enter' && event.key !== ' ') || !(event.target instanceof Element) || !event.target.matches('[data-t]')) return;
        event.preventDefault();
        event.target.dispatchEvent(new Event('click', { bubbles: true }));
    };

    // ---- what is told at a thing when it is tapped: in words, and what else a chord or a word may be
    const [told, setTold] = useState<{ anchor: HTMLElement; words: string[]; names: ReactNode[]; facts: Fact[] } | null>(null);
    const untell = useCallback(() => setTold(null), []);
    useEffect(untell, [rows, untell]);
    useEffect(() => {
        if (!told) return;
        // (it stands at its thing: the page moved, it is gone)
        addEventListener('scroll', untell, { capture: true });
        return () => removeEventListener('scroll', untell, { capture: true });
    }, [told, untell]);
    const tells = (words: string[], { names = [], facts = [] }: { names?: ReactNode[]; facts?: Fact[] } = {}) => ({
        'aria-haspopup': 'dialog' as const,
        onClick: (event: MouseEvent<HTMLElement>) => {
            event.stopPropagation();
            setTold(told?.anchor === event.currentTarget ? null : { anchor: event.currentTarget, words, names, facts });
        },
    });
    // a word that is not certain, whole: its syllables are told of together
    const wholes = useMemo(() => {
        const found = new Map<string[], string>();
        for (const line of lines) if (line.kind === 'sung') for (const piece of line.pieces) if (piece.kind === 'syllable' && piece.unsure) found.set(piece.unsure, (found.get(piece.unsure) ?? '') + piece.text);
        return found;
    }, [lines]);

    // ---- the rows drawn
    const pressed = (time: number | null) => (time === null ? {} : { 'data-t': time, role: 'button', tabIndex: 0 });
    const styles = (item: TextItem | SyllableItem) => item.style.map(one => `ar-${one}`);

    const change = (item: ChangeItem, key: number, col?: number) => {
        const { short, told: facts, staff } = changeWords(item);
        return <span key={key} className={item.unimportant ? 'ar-change ar-pale' : 'ar-change'} style={col === undefined ? undefined : { left: `${col}ch` }} {...pressed(item.time)} {...tells(short, { facts })}>{staff && <span className="ar-staff" dangerouslySetInnerHTML={{ __html: staff.html }} />}{short.join(' · ')}</span>;
    };
    const fly = ({ col, item }: Fly, key: number) => {
        if (item.kind === 'change') return <span key={key} className="ar-fly" style={{ left: `${col}ch` }}>{change(item, 0)}</span>;
        if (item.kind === 'text') return <span key={key} className={['ar-fly', 'ar-said', ...styles(item), item.unimportant ? 'ar-pale' : ''].join(' ')} style={{ left: `${col}ch` }}>{item.text.trim()}</span>;
        const { text, html, degree } = shownChord(item);
        const own = behind(item.capo), names = [item.name, ...item.unsure ?? []].map(name => (/^[A-G]/.test(name) ? <b dangerouslySetInnerHTML={{ __html: chordNameHtml(name, own) }} /> : <b>{name}</b>));
        const said = [item.still && t('analysis.page.still'), item.unsure && t('analysis.page.notCertain')].filter(one => typeof one === 'string');
        return (
            <span key={key} className={item.still ? 'ar-fly ar-chord ar-still' : 'ar-fly ar-chord'} style={{ left: `${col}ch` }} {...pressed(item.time)}
                {...(said.length > 0 && tells(said, { names }))}
                {...(item.silent ? {} : { 'data-chord': chordData(item.name, behind(item.capo)), 'data-shown': text, 'data-pitches': item.notes.map(note => pitchOf(note) + view.transpose).join(' ') })}>
                <span dangerouslySetInnerHTML={{ __html: html }} />{degree && <small className="ar-degree">{degree}</small>}
            </span>
        );
    };
    const sectionName = (item: SectionItem) => item.name ?? t(`analysis.page.parts.${item.label!}`);
    const unit = (item: Unit, key: number) => (item.kind === 'section' ? <b key={key} className="ar-heading" {...pressed(item.time)}>{sectionName(item)}</b>
        : item.kind === 'change' ? change(item, key)
        : item.kind === 'text' ? <span key={key} className={[...styles(item), item.unimportant ? 'ar-pale' : ''].join(' ')}>{item.text}</span>
        : null);

    const run = (one: Run, key: number): ReactNode => {
        if ('gap' in one) return <span key={key} className={one.mark ? `ar-gap ar-${one.mark}` : 'ar-gap'} style={{ width: `${one.gap}ch` }} aria-hidden="true" data-t={one.of?.time} />;
        const { text, item } = one;
        if (item.kind !== 'syllable') return item.kind === 'text' ? unit({ ...item, text }, key) : null;
        const core = text.trimEnd();
        if (!core) return text;
        // (the space after a syllable is not lit)
        return (
            <span key={key}>
                <span className={['ar-syllable', ...styles(item), item.unsure ? 'ar-doubt' : ''].join(' ')} data-e={item.end} {...pressed(item.time)}
                    {...(item.unsure && tells([t('analysis.page.wordNotCertain')], { names: [wholes.get(item.unsure)!.trim(), ...item.unsure].map(word => <b>{word}</b>) }))}>{core}</span>
                {text.slice(core.length)}
            </span>
        );
    };
    /** The runs of a row, those that two voices sing together under one line. */
    const words = (runs: Run[]): ReactNode[] => {
        const second = (one: Run | undefined) => !!one && 'item' in one && one.item.kind === 'syllable' && one.item.second;
        const sung = runs.map((one, i) => ('text' in one && one.text.trim() ? i : -1)).filter(i => i >= 0);
        const out: ReactNode[] = [];
        for (let i = 0; i < runs.length; i++) {
            if (!second(runs[i])) {
                out.push(run(runs[i]!, i));
                continue;
            }
            let to = i;
            for (const next of sung) if (next > to) { if (!second(runs[next])) break; to = next; }
            out.push(<span key={i} className="ar-second" onClick={event => { if (event.target === event.currentTarget) tells([t('analysis.page.second')]).onClick(event); }}>{runs.slice(i, to + 1).map((one, k) => run(one, k))}</span>);
            i = to;
        }
        return out;
    };

    return (
        <>
            {Following && <Following onTime={onTime} />}
            <div className="ar-page" ref={box} onClick={(event: MouseEvent<HTMLDivElement>) => press(event.target)} onKeyDown={onKey}>
                <span className="ar-probe" aria-hidden="true">{'0'.repeat(20)}</span>
                {rows.map((row, i) => (row.kind === 'blank' ? <div key={i} className="ar-row ar-blank" />
                    : row.kind === 'free' ? <div key={i} className="ar-row ar-free">{row.pieces.map(unit)}</div>
                    : (
                        <div key={i} className="ar-row">
                            {row.above.length > 0 && <div className="ar-over">{row.above.map(fly)}</div>}
                            {row.flies.length > 0 && <div className="ar-over">{row.flies.map(fly)}</div>}
                            {row.runs && <div className="ar-words">{words(row.runs)}</div>}
                        </div>
                    )))}
            </div>
            <Popover anchor={told?.anchor ?? null} onClose={untell} width={260} label={told?.words.join('. ')}>
                {told && (told.facts.length > 0 ? <Facts all={told.facts} /> : (
                    <div className={told.names.length ? 'ar-told ar-names' : 'ar-told'}>
                        {told.words.map(words => <p key={words}>{words}</p>)}
                        {told.names.map((name, k) => <span key={k}>{k > 0 && <i>{t('analysis.page.or')}</i>}{name}</span>)}
                    </div>
                ))}
            </Popover>
        </>
    );
}
