// A score's guitars and basses written as tabs: MusicXML made of the score's own, with the string and the fret of every
// note, for the engraver the Score view draws with.
//
//   stringParts(score)               → the score's parts played on a guitar or a bass, in its order
//   tabbed(xml, part, reading)       → the MusicXML of that part's tab, the tuning and the capo it is for
//   tabsFile(xml, parts, readingOf)  → all of them in one MusicXML, for other programs: each a staff of tab
//
// Where the score says how a note is taken (<technical><string/><fret/></technical>, in the tuning and with the capo of
// its <staff-details>, frets counted from the capo), it is taken so; the rest is placed beside it (strings.ts), by the
// chords' shapes at their times. What the score says that is not the written note at all is not kept.

import type { Score } from '../../../data/analysis';
import { beatLengths, placing } from '../../voices';
import { BASS, GUITAR, bestNeck, lowerNecks, taken, type Kind, type Neck, type Place, type Sound } from './strings';

export interface StringPart { index: number; kind: Kind }

/** A way the song's chords are taken on the guitar, as the arrangement tells it: its tuning, its capo, the frets from the nut at a time. */
export interface ChordsWay { strings: number[]; capo: number; shapeAt: (seconds: number) => readonly number[] | null }

export interface Taking {
    /** semitones the score has been moved by */
    tone: number;
    /** null: the one that suits it best */
    capo: number | null;
    ways: readonly ChordsWay[];
    times: Score['times'];
}
export interface Reading extends Taking {
    /** the notes written above the tab; the voice with its words above them */
    notes: boolean;
    words: boolean;
}

export interface Tabbed {
    xml: string; neck: Neck;
    /** how many of its notes the hands do not reach, and are not in the tab */
    lost: number;
    /** whether the score itself says how any of them is taken */
    told: boolean;
}

const HIGHEST_CAPO = 7;
const NATURAL: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const child = (el: Element, name: string) => [...el.children].find(one => one.localName === name) ?? null;
const children = (el: Element, name: string) => [...el.children].filter(one => one.localName === name);
const numberIn = (el: Element | null, name: string) => Number((el && child(el, name)?.textContent) ?? 0);
const midi = (step: string, alter: number, octave: number) => 12 * (octave + 1) + NATURAL[step]! + alter;
const parsed = (xml: string) => new DOMParser().parseFromString(xml, 'application/xml');

function kindOf(about: Element | undefined, part: Element | undefined): Kind | null {
    const program = Number(about?.querySelector('midi-instrument > midi-program')?.textContent ?? 0);
    if (program >= 25 && program <= 32) return 'guitar';
    if (program >= 33 && program <= 40) return 'bass';
    // (one written with its strings, whatever it sounds as)
    const strings = part?.querySelectorAll('staff-tuning').length ?? 0;
    return strings ? (strings < 6 ? 'bass' : 'guitar') : null;
}

const read = new WeakMap<Score, StringPart[]>();

export function stringParts(score: Score): StringPart[] {
    let parts = read.get(score);
    if (!parts) read.set(score, parts = partsIn(score.musicXml));
    return parts;
}

function partsIn(xml: string): StringPart[] {
    const doc = parsed(xml), parts = [...doc.querySelectorAll('score-partwise > part')];
    return [...doc.querySelectorAll('part-list > score-part')].flatMap((about, index) => {
        const kind = kindOf(about, parts.find(part => part.getAttribute('id') === about.getAttribute('id')));
        return kind ? [{ index, kind }] : [];
    });
}

/** A part's notes with a pitch, each at its time; those tied are one. */
function soundsOf(part: Element, strings: number, reading: Taking) {
    const sounds: Sound[] = [], notes = new Map<Element, number>(), tied = new Map<string, number>();
    const starts: number[] = [];
    let divisions = 1, transposed = 0, start = 0;
    children(part, 'measure').forEach((measure, m) => {
        starts.push(start);
        const bar = reading.times?.bars[m], end = reading.times && (reading.times.bars[m + 1]?.beats[0] ?? reading.times.end);
        const seconds = bar?.beats.length ? placing(bar.beats, end!, beatLengths(bar.timeSignature, bar.beats.length)) : null;
        let now = 0, began = 0, longest = 0;
        for (const el of measure.children) {
            const duration = numberIn(el, 'duration') / divisions;
            if (el.localName === 'attributes') {
                divisions = numberIn(el, 'divisions') || divisions;
                const transpose = child(el, 'transpose');
                if (transpose) transposed = numberIn(transpose, 'chromatic') + 12 * numberIn(transpose, 'octave-change');
            } else if (el.localName === 'backup') now -= duration;
            else if (el.localName === 'forward') now += duration;
            else if (el.localName === 'note') {
                const grace = !!child(el, 'grace');
                if (!child(el, 'chord') && !grace) {
                    began = now;
                    now += duration;
                }
                const pitch = child(el, 'pitch');
                if (!pitch) continue;
                // (a grace note comes just before its own)
                const at = start + (grace ? now - 0.05 : began), until = start + (grace ? now : began + duration);
                const sound = midi(child(pitch, 'step')!.textContent!.trim(), numberIn(pitch, 'alter'), numberIn(pitch, 'octave')) + transposed;
                const key = `${child(el, 'voice')?.textContent ?? ''} ${sound}`, ties = children(el, 'tie').map(tie => tie.getAttribute('type'));
                let i = ties.includes('stop') ? tied.get(key) : undefined;
                if (i === undefined) {
                    const technical = el.querySelector('notations > technical'), string = numberIn(technical, 'string');
                    const told = technical && string && child(technical, 'fret') ? { string: strings - string, fret: numberIn(technical, 'fret') } : undefined;
                    const time = seconds?.(began);
                    const shape = time === undefined ? null : reading.ways.map(way => way.shapeAt(time + 0.02)).find(Boolean) ?? null;
                    i = sounds.push({ at, until, pitch: sound, told, shape: shape && shape.map(fret => (fret < 0 ? fret : fret + reading.tone)) }) - 1;
                } else sounds[i]!.until = until;
                if (ties.includes('start')) tied.set(key, i);
                else tied.delete(key);
                notes.set(el, i);
            }
            longest = Math.max(longest, now);
        }
        start += longest;
    });
    return { sounds, notes };
}

/** The tuning and the capo the score states for a part. */
function statedNeck(part: Element): { strings: number[]; capo: number } | null {
    const details = [...part.querySelectorAll('staff-details')].find(one => child(one, 'staff-tuning'));
    if (!details) return null;
    const strings = children(details, 'staff-tuning')
        .sort((a, b) => Number(a.getAttribute('line')) - Number(b.getAttribute('line')))
        .map(one => midi(child(one, 'tuning-step')!.textContent!.trim(), numberIn(one, 'tuning-alter'), numberIn(one, 'tuning-octave')));
    return { strings, capo: numberIn(details, 'capo') };
}

function necksFor(kind: Kind, sounds: readonly Sound[], stated: ReturnType<typeof statedNeck>, { tone, capo, ways }: Taking): Neck[] {
    const known = stated ? [stated] : kind === 'guitar' && ways.length ? ways : [{ strings: kind === 'guitar' ? GUITAR : BASS, capo: 0 }];
    const lowest = Math.min(...sounds.map(one => one.pitch));
    const tunings = [...known.map(one => one.strings), ...stated ? [] : lowerNecks(kind, lowest)];
    const necks: Neck[] = [];
    const add = (strings: readonly number[], fret: number, isStated: boolean) => {
        if (fret < 0 || necks.some(one => one.capo === fret && String(one.strings) === String(strings))) return;
        necks.push({ strings, capo: fret, stated: isStated });
    };
    if (capo !== null) for (const [i, strings] of tunings.entries()) add(strings, capo, i < known.length);
    else if (kind === 'bass') {
        for (const [i, strings] of tunings.entries()) add(strings, known[i]?.capo ?? 0, i < known.length);
    } else {
        // (moved up, it may be played as it was with the capo as much higher)
        for (const one of known) {
            if (one.capo + tone <= HIGHEST_CAPO) add(one.strings, one.capo + tone, true);
            if (tone) add(one.strings, 0, false);
        }
        for (const strings of tunings.slice(known.length)) add(strings, 0, false);
        if (!necks.length) add(tunings[0]!, 0, true);
    }
    return necks;
}

const STEPS = [['C', 0], ['C', 1], ['D', 0], ['E', -1], ['E', 0], ['F', 0], ['F', 1], ['G', 0], ['A', -1], ['A', 0], ['B', -1], ['B', 0]] as const;

/** A score to be written anew: its parts, in the order of its list, with what is said of each. */
function opened(xml: string) {
    const doc = parsed(xml), root = doc.documentElement, list = doc.querySelector('part-list')!;
    const make: Make = (name, text, inside = []) => {
        const el = doc.createElementNS(root.namespaceURI, name);
        if (text !== undefined) el.textContent = String(text);
        el.append(...inside);
        return el;
    };
    const abouts = children(list, 'score-part'), parts = abouts.map(about => children(root, 'part').find(part => part.getAttribute('id') === about.getAttribute('id'))!);
    return { doc, root, list, make, abouts, parts };
}

/** Where a part's notes are taken. */
function placed(part: Element, kind: Kind, reading: Taking) {
    const stated = statedNeck(part);
    const { sounds, notes } = soundsOf(part, stated?.strings.length ?? (kind === 'guitar' ? 6 : 4), reading);
    const neck = bestNeck(sounds, necksFor(kind, sounds, stated, reading)), { places } = taken(sounds, neck);
    return { sounds, notes, neck, places };
}

export function tabsFile(xml: string, strung: readonly StringPart[], readingOf: (part: StringPart) => Taking): string {
    const { doc, list, make, abouts, parts } = opened(xml);
    for (const one of strung) {
        const part = parts[one.index]!, { notes, neck, places } = placed(part, one.kind, readingOf(one));
        for (const note of part.querySelectorAll('note')) writeTab(note, note, notes, places, neck, make);
        // (its key and how it sounds beside what is written stay: other programs make the notes of the tab)
        writeStrings(part, neck, make, ['clef', 'staff-details']);
    }
    const kept = new Set(strung.map(one => one.index)), others = parts.filter((_, i) => !kept.has(i));
    markTop(parts[strung[0]!.index]!, others, make);
    for (const one of others) one.remove();
    list.replaceChildren(...abouts.filter((_, i) => kept.has(i)));
    return `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(doc.documentElement)}`;
}

export function tabbed(xml: string, { index, kind }: StringPart, reading: Reading): Tabbed {
    const { doc, root, list, make, abouts, parts } = opened(xml);
    const part = parts[index]!, { sounds, notes, neck, places } = placed(part, kind, reading);

    // the parts shown: the voice with its words, the part's notes, its tab
    const tab = part.cloneNode(true) as Element, about = abouts[index]!.cloneNode(true) as Element;
    const written = [...part.querySelectorAll('note')], copies = [...tab.querySelectorAll('note')];
    written.forEach((note, i) => {
        writeTab(copies[i]!, note, notes, places, neck, make);
        writeHeld(copies[i]!, note, make);
    });
    writeStrings(tab, neck, make, ['key', 'clef', 'staff-details', 'staves', 'transpose', 'instruments']);
    tab.setAttribute('id', 'tab');
    about.setAttribute('id', 'tab');
    const words = reading.words ? parts.findIndex((one, i) => i !== index && one.querySelector('lyric')) : -1;
    const shown = [...words >= 0 ? [words] : [], ...reading.notes ? [index] : []];
    if (reading.notes) child(about, 'part-name')!.textContent = '';
    const top = shown.length ? parts[shown[0]!]! : tab;
    markTop(top, parts.filter(one => one !== top), make);
    // (what stands over the top part, and by the notes, is not written again lower)
    for (const one of [...shown.map(i => parts[i]!), tab]) if (one !== top) for (const el of one.querySelectorAll('harmony, direction')) {
        if ((one === tab && reading.notes) || el.localName === 'harmony' || el.querySelector('rehearsal, metronome')) el.remove();
    }
    for (const one of parts) one.remove();
    list.replaceChildren(...shown.map(i => abouts[i]!), about);
    root.append(...shown.map(i => parts[i]!), tab);
    return { xml: new XMLSerializer().serializeToString(doc), neck, lost: places.filter(one => !one).length, told: sounds.some(one => one.told) };
}

/** Whether a note stands at its bar's beginning, in its voice. */
function beginsBar(note: Element): boolean {
    for (let el = note.previousElementSibling; el; el = el.previousElementSibling) {
        if (el.localName === 'backup') return true;
        if (el.localName === 'forward' || (el.localName === 'note' && !child(el, 'grace') && !(child(note, 'chord') && sameChord(el, note)))) return false;
    }
    return true;
}
/** Whether every note after this one, up to the other, is of its chord. */
function sameChord(one: Element, other: Element): boolean {
    for (let el: Element | null = other; el && el !== one; el = el.previousElementSibling) if (!child(el, 'chord')) return false;
    return true;
}

export type Make = (name: string, text?: string | number, inside?: Element[]) => Element;

/** A note of the tab: its string and fret, and nothing that is of the notes alone. */
function writeTab(note: Element, source: Element, notes: ReadonlyMap<Element, number>, places: readonly (Place | null)[], neck: Neck, make: Make): void {
    const i = notes.get(source);
    for (const name of ['accidental', 'lyric', 'stem']) for (const el of children(note, name)) el.remove();
    if (i === undefined) return;
    const place = places[i];
    if (!place) {
        // out of reach: the next note of its chord takes its place in time; alone, it is a rest
        const next = note.nextElementSibling;
        if (!child(note, 'chord') && next?.localName === 'note' && child(next, 'chord')) child(next, 'chord')!.remove();
        else if (!child(note, 'chord')) {
            child(note, 'pitch')!.replaceWith(make('rest'));
            for (const name of ['tie', 'notations', 'beam', 'notehead']) for (const el of children(note, name)) el.remove();
            return;
        }
        note.remove();
        return;
    }
    let notations = child(note, 'notations');
    if (!notations) note.append(notations = make('notations'));
    for (const el of children(notations, 'fermata')) el.remove();
    let technical = child(notations, 'technical');
    if (!technical) notations.append(technical = make('technical'));
    for (const name of ['string', 'fret', 'fingering']) for (const el of children(technical, name)) el.remove();
    technical.prepend(make('string', neck.strings.length - place.string), make('fret', place.fret));
}

/** One held on by a tie is not struck: no number, or one in brackets where a bar begins. */
function writeHeld(note: Element, source: Element, make: Make): void {
    const notations = child(note, 'notations');
    if (!notations || !child(note, 'pitch') || !children(note, 'tie').some(tie => tie.getAttribute('type') === 'stop')) return;
    if (beginsBar(source)) {
        const head = child(note, 'notehead') ?? make('notehead', 'normal');
        head.setAttribute('parentheses', 'yes');
        if (!head.parentNode) note.insertBefore(head, notations);
    } else notations.setAttribute('print-object', 'no');
}

/** The tab's own staff: a line a string, its tuning and its capo; without what is told of the notes' staff in `dropped`. */
function writeStrings(tab: Element, neck: Neck, make: Make, dropped: readonly string[]): void {
    for (const attributes of tab.querySelectorAll('attributes')) {
        for (const name of dropped) for (const el of children(attributes, name)) el.remove();
    }
    const measure = child(tab, 'measure')!;
    let attributes = child(measure, 'attributes');
    if (!attributes) measure.prepend(attributes = make('attributes'));
    const after = child(attributes, 'transpose');
    for (const el of [
        make('clef', undefined, [make('sign', 'TAB'), make('line', Math.ceil(neck.strings.length / 2))]),
        make('staff-details', undefined, [
            make('staff-lines', neck.strings.length),
            ...neck.strings.map((open, i) => {
                const [step, alter] = STEPS[open % 12]!, tuning = make('staff-tuning', undefined, [
                    make('tuning-step', step), ...alter ? [make('tuning-alter', alter)] : [], make('tuning-octave', Math.floor(open / 12) - 1),
                ]);
                tuning.setAttribute('line', String(i + 1));
                return tuning;
            }),
            ...neck.capo ? [make('capo', neck.capo)] : [],
        ]),
    ]) attributes.insertBefore(el, after);
}

/** The chord symbols, the sections and the tempo, written over the top part, each at its time, when they stand in one not shown. */
export function markTop(top: Element, others: readonly Element[], make: Make): void {
    const measures = children(top, 'measure');
    const has = (name: string) => !!top.querySelector(name);
    const wanted = [['harmony', has('harmony')], ['rehearsal', has('rehearsal')], ['metronome', has('metronome')]] as const;
    let divisions = 1;
    const at = measures.map(measure => (divisions = Number(measure.querySelector('divisions')?.textContent ?? divisions)));
    const taken = new Set(wanted.filter(([, there]) => there).map(([name]) => name as string));
    for (const part of others) {
        const found = new Set<string>();
        let own = 1;
        children(part, 'measure').forEach((measure, m) => {
            let now = 0;
            const target = measures[m], marks: { quarters: number; el: Element }[] = [];
            for (const el of measure.children) {
                if (el.localName === 'attributes') own = numberIn(el, 'divisions') || own;
                else if (el.localName === 'backup') now -= numberIn(el, 'duration') / own;
                else if (el.localName === 'forward' || (el.localName === 'note' && !child(el, 'chord') && !child(el, 'grace'))) now += numberIn(el, 'duration') / own;
                else {
                    const name = el.localName === 'harmony' ? 'harmony' : el.localName === 'direction' ? ['rehearsal', 'metronome'].find(one => el.querySelector(one)) : null;
                    if (!name || taken.has(name)) continue;
                    found.add(name);
                    const copy = el.cloneNode(true) as Element;
                    for (const extra of ['staff', 'offset', 'voice']) child(copy, extra)?.remove();
                    marks.push({ quarters: now + numberIn(el, 'offset') / own, el: copy });
                }
            }
            if (!target || !marks.length) return;
            const before = [...target.children].find(one => !['attributes', 'print', 'barline'].includes(one.localName)) ?? null;
            let place = 0;
            const move = (to: number) => {
                if (to !== place) target.insertBefore(make(to > place ? 'forward' : 'backup', undefined, [make('duration', Math.abs(to - place))]), before);
                place = to;
            };
            for (const { quarters, el } of marks.sort((a, b) => a.quarters - b.quarters)) {
                move(Math.max(0, Math.round(quarters * at[m]!)));
                target.insertBefore(el, before);
            }
            move(0);
        });
        for (const name of found) taken.add(name);
    }
}
