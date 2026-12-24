// An arrangement — a song written out whole (the source contract's Arrangement) — read for its page: line after line,
// with one variant's chords, everything with its time. Data in, data out; no DOM.
//
//   readPage(arrangement, variant, fingering) → Line[]
//
// `fingering`: the way the chords are taken, when one is chosen: every chord and key then says the fret its capo is on,
// and where the capo is moved in the song the page says so; else they are as they sound.

import type { Schemas } from '../../../api/client';

export type Arrangement = Schemas['SourceV2Arrangement'];
export type Variant = Schemas['SourceV2ArrangementVariant'];
export type Fingering = Schemas['SourceV2ArrangementFingering'];
export type Relation = Schemas['SourceV2SyllableRelation'];
type Place = Schemas['SourceV2ChordPlace'];
type Piece = Schemas['SourceV2ArrangementPiece'];
type GivenLine = Schemas['SourceV2ArrangementLine'];
type Style = Schemas['SourceV2TextStyle'];

export interface ChordItem {
    kind: 'chord';
    /** its name as it sounds; "N.C." and "X" where none does */
    name: string;
    silent: boolean;
    degree: string | null;
    notes: string[];
    unsure: string[] | null;
    time: number;
    /** the fret the capo is on there */
    capo: number;
    /** it was struck before the part that begins here, and still sounds */
    still: boolean;
}
export interface TextItem { kind: 'text'; text: string; style: Style[]; unimportant: boolean; time: number | null }
export interface SectionItem { kind: 'section'; label: Schemas['SourceV2SectionLabel'] | null; name: string | null; time: number }
/** What changes at a place; what does not is null (a key: undefined; null is no key from here on). */
export interface ChangeItem {
    kind: 'change';
    key: string | null | undefined;
    meter: string | null;
    /** none for one that is another number for the same speed, as the meter counts another note */
    tempo: { bpm: number; beatUnit: NoteValue } | null;
    swing: Schemas['SourceV2Swing'] | null;
    gradual: Schemas['SourceV2TempoChangeKind'] | null;
    fade: boolean;
    capo: number | null;
    /** the fret the capo is on there: the key is named behind it */
    behind: number;
    unimportant: boolean;
    time: number;
}
export interface SyllableItem {
    kind: 'syllable';
    text: string;
    time: number;
    end: number;
    /** the place of its vowel among its letters */
    vowel: number;
    /** it goes on a word begun before it */
    inside: boolean;
    second: boolean;
    unsure: string[] | null;
    style: Style[];
    places: { relation: Relation; items: Item[] }[];
}
export type Item = ChordItem | TextItem | ChangeItem;
export type Unit = Item | SectionItem | SyllableItem;
export interface NoteValue { denominator: number; dotted: boolean }

export type Line =
    | { kind: 'blank' }
    /** text, headings and changes: no chords and no sung words */
    | { kind: 'free'; pieces: Unit[] }
    /** a row of chords, with the texts and the changes among them; `under`: what stands below it */
    | { kind: 'chords'; items: Item[]; under: Unit[] }
    | { kind: 'sung'; pieces: Unit[] };

/** Heard as one with the syllable; under a syllable that is held. The others sound while the voice is silent. */
export const ON: ReadonlySet<Relation> = new Set<Relation>(['together', 'anticipation', 'laidBack']);
export const UNDER: ReadonlySet<Relation> = new Set<Relation>(['held', 'melisma', 'release']);

const into = (place: { at?: Schemas['SourceV2Fraction'] | null }) => (place.at ? place.at.numerator / place.at.denominator : 0);
/** Places in the order of the music. */
export const orderOf = (place: Place) => place.bar * 1000 + place.beat + into(place);
const SAME = 1e-6;
const idOf = (place: Place) => String(Math.round(orderOf(place) * 1e5));

/** When a place is, seconds. */
export function timeOf(arrangement: Arrangement, place: Place): number {
    const { bars, end } = arrangement, bar = bars[place.bar];
    if (!bar) return end;
    const start = bar.beats[place.beat - 1]!, next = bar.beats[place.beat] ?? bars[place.bar + 1]?.beats[0] ?? end;
    return start + into(place) * (next - start);
}

/** The note a meter's tempo counts: a quarter in 4/4, a dotted quarter in 6/8, an eighth in 2+2+3/8. */
export function noteOf(meter: string | null): NoteValue {
    const [, top = '4', bottom = '4'] = /^([\d+]+)\/(\d+)$/.exec(meter ?? '') ?? [];
    return ['6', '9', '12'].includes(top) ? { denominator: Number(bottom) / 2, dotted: true } : { denominator: Number(bottom), dotted: false };
}

const VOWEL = /[aeiouyаеёиоуыэюяіїєæœøıαεηιουω]/i;
/** The place of the vowel a syllable is sung on among its characters; of one with no vowel, its first letter's. */
export function vowelAt(text: string): number {
    const bare = Array.from(text, c => c.normalize('NFD')[0]!);
    const is = (i: number) => i >= 0 && i < bare.length && VOWEL.test(bare[i]!);
    for (let i = 0; i < bare.length; i++) {
        if (!is(i)) continue;
        if (/y/i.test(bare[i]!) && is(i + 1)) continue;                                   // ("you": the y is no vowel)
        if (/u/i.test(bare[i]!) && /q/i.test(bare[i - 1] ?? '') && is(i + 1)) continue;   // ("queen")
        return i;
    }
    return Math.max(0, bare.findIndex(c => /[\p{L}\p{N}]/u.test(c)));
}

const PITCH: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** A key as it is played behind a capo: what tells it from another, whatever its name. */
function played(key: string | null, capo: number): string | null {
    if (!key) return null;
    const minor = key.endsWith('m'), tonic = minor ? key.slice(0, -1) : key, signs = tonic.slice(1);
    return `${(((PITCH[tonic[0]!]! + (signs.startsWith('b') ? -signs.length : signs.length) - capo) % 12) + 12) % 12}${minor ? 'm' : ''}`;
}

type Told = Omit<ChangeItem, 'kind' | 'unimportant' | 'time'>;
const says = (change: Told) => change.key !== undefined || !!(change.meter || change.tempo || change.swing || change.gradual) || change.fade || change.capo !== null;

/** What the bars say, by its place. */
function changesOf(arrangement: Arrangement, capoAt: (place: Place) => number, moves: { place: Place; capo: number }[]): Map<string, Told> {
    const changes = new Map<string, Told>();
    const at = (place: Place): Told => {
        const id = idOf(place);
        let found = changes.get(id);
        if (!found) changes.set(id, found = { key: undefined, meter: null, tempo: null, swing: null, gradual: null, fade: false, capo: null, behind: capoAt(place) });
        return found;
    };
    let meter: string | null = null, speed: number | null = null, swing: Told['swing'] = 'none', before: string | null | undefined;
    const keys: { place: Place; key: string | null }[] = [];
    arrangement.bars.forEach((bar, b) => {
        const first: Place = { bar: b, beat: 1 };
        if (bar.timeSignature && bar.timeSignature !== meter) at(first).meter = meter = bar.timeSignature;
        if (bar.swing && bar.swing !== swing) at(first).swing = swing = bar.swing;
        for (const mark of bar.keys) keys.push({ place: { bar: b, beat: mark.beat, at: mark.at }, key: mark.key ?? null });
        for (const mark of bar.tempos) {
            const beatUnit = noteOf(meter), now = mark.bpm / beatUnit.denominator * (beatUnit.dotted ? 1.5 : 1), place: Place = { bar: b, beat: mark.beat, at: mark.at };
            const beside = changes.get(idOf(place))?.meter || bar.keys.some(key => key.beat === mark.beat && Math.abs(into(key) - into(mark)) < SAME);
            if (speed === null || Math.abs(now - speed) > SAME || !beside) at(place).tempo = { bpm: mark.bpm, beatUnit };
            speed = now;
        }
    });
    // (behind a moved capo a key that sounds anew may be played as the one before: that is no change; and where the capo
    // alone is moved, the key played changes)
    const marks = [...keys, ...moves.map(move => ({ place: move.place, key: undefined }))].sort((a, b) => orderOf(a.place) - orderOf(b.place));
    let sounds: string | null = null;
    marks.forEach((mark, i) => {
        if (mark.key !== undefined) sounds = mark.key;
        const next = marks[i + 1];
        if (next && Math.abs(orderOf(next.place) - orderOf(mark.place)) < SAME) return;
        const now = played(sounds, capoAt(mark.place));
        if (now !== before) at(mark.place).key = sounds;
        before = now;
    });
    for (const stretch of arrangement.tempoChanges) at(stretch.from).gradual = stretch.kind;
    if (arrangement.fadeOut) at(arrangement.fadeOut.from).fade = true;
    for (const move of moves) at(move.place).capo = move.capo;
    return changes;
}

export function readPage(arrangement: Arrangement, variant: Variant, fingering: Fingering | null): Line[] {
    const moves = fingering?.capoChanges ?? [];
    const capoAt = (place: Place) => moves.filter(move => orderOf(move.place) <= orderOf(place) + SAME).pop()?.capo ?? fingering?.capo ?? 0;
    const changes = changesOf(arrangement, capoAt, moves);
    const time = (place: Place) => timeOf(arrangement, place);
    const things: { place: Place; item: ChordItem }[] = [
        ...variant.chords.map(c => ({ place: c.place, item: { kind: 'chord' as const, name: c.name, silent: false, degree: c.degree ?? null, notes: c.notes, unsure: c.unsure ?? null, time: time(c.place), capo: capoAt(c.place), still: false } })),
        ...arrangement.silences.map(s => ({ place: s.from, item: { kind: 'chord' as const, name: s.kind === 'stop' ? 'X' : 'N.C.', silent: true, degree: null, notes: [], unsure: null, time: time(s.from), capo: 0, still: false } })),
    ].sort((a, b) => orderOf(a.place) - orderOf(b.place));
    const byPlace = new Map(things.map(thing => [idOf(thing.place), thing.item]));

    const changeOf = (place: Place, unimportant: boolean): ChangeItem | null => {
        const told = changes.get(idOf(place));
        return told && says(told) ? { kind: 'change', ...told, unimportant: unimportant && told.capo === null, time: time(place) } : null;
    };
    // where the capo is moved and the page has nothing of its own: over the chord that begins there, or the next one
    const onPage = new Set(arrangement.page.flatMap(line => line.content).flatMap(piece => (piece.change ? [idOf(piece.change)] : [])));
    const overChord = new Map<string, Item[]>();
    for (const move of moves) {
        const next = things.find(thing => orderOf(thing.place) >= orderOf(move.place) - SAME), change = changeOf(move.place, false);
        if (!onPage.has(idOf(move.place)) && next && change) overChord.set(idOf(next.place), [...(overChord.get(idOf(next.place)) ?? []), change]);
    }

    const textOf = (piece: Piece): TextItem => ({ kind: 'text', text: piece.text!, style: piece.style, unimportant: piece.unimportant, time: piece.place ? time(piece.place) : null });
    const itemsOf = (piece: Piece): Exclude<Unit, SyllableItem | ChordItem>[] => {
        if (piece.change) {
            const change = changeOf(piece.change, piece.unimportant);
            return change ? [change] : [];
        }
        if (piece.section == null) return [textOf(piece)];
        const section = arrangement.sections[piece.section]!;
        return [{ kind: 'section', label: section.label ?? null, name: section.name ?? null, time: time(section.place) }];
    };

    // The chord a part begins under when none of its own is there yet: struck before the part's first line, at the last
    // word of the part before, say, and still sounding. Its time here is where the part begins.
    const stillOf = (section: Place, line: GivenLine): ChordItem[] => {
        const word = line.content.flatMap(piece => piece.syllables ?? [])[0], sung = word?.start ?? null, stretch = line.chords ?? null;
        const own = stretch && things.find(thing => orderOf(thing.place) >= orderOf(stretch.from) && orderOf(thing.place) < orderOf(stretch.to));
        const before = things.filter(thing => (stretch ? orderOf(thing.place) < orderOf(stretch.from) : sung !== null && thing.item.time <= sung)).pop();
        if (!before || before.item.silent || (own && orderOf(own.place) <= orderOf(section) + SAME)) return [];
        const times = [sung, time(section), stretch ? time(stretch.from) : null].filter((t): t is number => t !== null && t > before.item.time && (!own || t < own.item.time));
        return [{ ...before.item, still: true, time: times.length ? Math.min(...times) : before.item.time }];
    };
    let part: Place | null = null;      // the part whose heading stands before, and none of its lines yet

    return arrangement.page.map((line): Line => {
        const { content } = line, stretch = line.chords ?? null, sung = content.some(piece => piece.syllables);
        if (!stretch && !content.length) return { kind: 'blank' };
        for (const piece of content) if (piece.section != null) part = arrangement.sections[piece.section]!.place;
        const still = part && (stretch || sung) ? stillOf(part, line) : [];
        if (stretch || sung) part = null;

        if (sung) {
            // the texts with a place go with the syllable that has it, and so does a change that comes with a chord written
            // before it: it stands over that chord, not after it
            const placed = new Map(overChord);
            const put = (place: Place, items: Item[]) => placed.set(idOf(place), [...(placed.get(idOf(place)) ?? []), ...items]);
            const begun = new Set<string>(), pieces: Unit[] = [], words: Piece[] = [];
            for (const piece of content) {
                if (piece.place) put(piece.place, [textOf(piece)]);
                else if (piece.change && begun.has(idOf(piece.change)) && byPlace.has(idOf(piece.change))) put(piece.change, itemsOf(piece) as ChangeItem[]);
                else words.push(piece);
                for (const syllable of piece.syllables ?? []) for (const { place } of syllable.places) begun.add(idOf(place));
            }
            for (const piece of words) {
                if (!piece.syllables) pieces.push(...itemsOf(piece));
                else {
                    const style: Style[] = piece.wordless && !piece.style.includes('italic') ? [...piece.style, 'italic'] : piece.style;
                    if (!pieces.some(one => one.kind === 'syllable')) pieces.push(...still);
                    piece.syllables.forEach((syllable, i) => pieces.push({
                        kind: 'syllable', text: syllable.text, time: syllable.start, end: syllable.end, vowel: vowelAt(syllable.text), inside: i > 0,
                        second: piece.secondVoice, unsure: piece.unsure ?? null, style,
                        places: syllable.places.map(({ place, relation }) => {
                            const thing = byPlace.get(idOf(place));
                            return { relation, items: [...(placed.get(idOf(place)) ?? []), ...(thing ? [thing] : [])] };
                        }).filter(place => place.items.length),
                    }));
                }
            }
            return { kind: 'sung', pieces };
        }
        if (!stretch) return { kind: 'free', pieces: content.flatMap(itemsOf) };
        // (a text or a change before what begins at its place)
        const among = content.flatMap(piece => {
            const place = piece.place ?? piece.change;
            return place ? (itemsOf(piece) as Item[]).map(item => ({ order: orderOf(place), item })) : [];
        });
        const chords = things.filter(thing => orderOf(thing.place) >= orderOf(stretch.from) - SAME && orderOf(thing.place) < orderOf(stretch.to) - SAME)
            .flatMap(thing => [...(overChord.get(idOf(thing.place)) ?? []), thing.item].map(item => ({ order: orderOf(thing.place), item })));
        const row = [...among, ...chords].map((one, i) => ({ ...one, i })).sort((a, b) => (Math.abs(a.order - b.order) < SAME ? a.i - b.i : a.order - b.order)).map(one => one.item);
        return { kind: 'chords', items: [...still, ...row], under: content.filter(piece => !piece.place && !piece.change).flatMap(itemsOf) };
    });
}
