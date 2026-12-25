// The other views of a song, read the way its arrangement is (wayOf.ts): the same bars and words, with the chords of the
// variant chosen, named as they are taken behind a capo. What comes from the API goes in, the same comes out.
//
//   timelineIn(timeline, arrangement, way)   // the time line; as it was, where the way is the arrangement's own
//   sheetIn(root, arrangement, way)          // the text with chords: a chord stands where the text had one at its place

import type { Schemas } from '../../../api/client';
import type { Timeline } from '../../../data/analysis';
import { chordName, keyName } from '../../../chords/names';
import { RepresentationSettings, SheetKey } from '../../../lib/representations';
import { orderOf, pitchOf, timeOf, type Arrangement, type Fingering } from './read';
import { chosen, type Way } from './wayOf';

type Place = Schemas['SourceV2ChordPlace'];
type Chord = Schemas['SourceV2ArrangementChord'];
type SheetRoot = Schemas['NodeHtml'];
type SheetNode = Schemas['NodeChild'];

const SAME = 1e-6;

/** The fret the capo is on at a place. */
export const capoAt = (fingering: Fingering | null, place: Place): number =>
    fingering?.capoChanges.filter(move => orderOf(move.place) <= orderOf(place) + SAME).pop()?.capo ?? fingering?.capo ?? 0;

const behind = (capo: number) => new RepresentationSettings({ transpose: -capo });

function reading(arrangement: Arrangement, way: Way) {
    const { variant, fingering } = chosen(arrangement, way);
    // (where the capo moves in the song the keys are told as they sound)
    const keys = behind(fingering && !fingering.capoChanges.length ? fingering.capo : 0);
    return {
        variant, own: variant === arrangement.variants[0] && !fingering, taken: !!fingering,
        named: (chord: Chord) => { const capo = capoAt(fingering, chord.place); return capo ? chordName(chord.name, behind(capo)) : chord.name; },
        key: (key: { tonic: string; isMinor: boolean }) => (keys.transpose ? keyName(key, keys) : key.tonic + (key.isMinor ? 'm' : '')),
    };
}

export function timelineIn(timeline: Timeline, arrangement: Arrangement, way: Way): Timeline {
    const { variant, own, taken, named, key } = reading(arrangement, way);
    if (own) return timeline;
    const things: { place: Place; chord: Chord | null; stop: boolean }[] = [
        ...variant.chords.map(chord => ({ place: chord.place, chord, stop: false })),
        ...arrangement.silences.map(silence => ({ place: silence.from, chord: null, stop: silence.kind === 'stop' })),
    ].sort((a, b) => orderOf(a.place) - orderOf(b.place));
    const starts = things.map(thing => timeOf(arrangement, thing.place));
    return {
        ...timeline,
        bars: timeline.bars.map(bar => (bar.key ? { ...bar, key: key(SheetKey.parse(bar.key)) } : bar)),
        chords: things.map(({ place, chord, stop }, i) => ({
            start: starts[i]!, end: starts[i + 1] ?? arrangement.end, place, fingerings: [],
            symbol: chord ? { kind: 'chord', name: named(chord) } : { kind: stop ? 'stop' : 'noChord' },
            degree: chord?.degree ?? null, pitches: chord?.notes.map(pitchOf) ?? [],
            // (behind a capo the notes sound otherwise than the chord is named)
            writtenNotes: chord && !taken ? chord.notes : null,
        })),
    };
}

const textOf = (node: SheetNode): string => node.nodeText?.text ?? (node.nodeChord ?? node.nodeHtml ?? node.nodeLine)?.children.map(textOf).join('') ?? '';
/** (the sheet counts bars from 1, and writes a part of a beat "3/4") */
const placeIn = ({ bar, beat, at }: Schemas['SheetPlace']): Place => {
    const [numerator, denominator] = at?.split('/').map(Number) ?? [];
    return { bar: bar - 1, beat, ...(numerator && denominator && { at: { numerator, denominator } }) };
};
const sheetOrder = (place: Schemas['SheetPlace']) => orderOf(placeIn(place));
const sheetPlace = ({ bar, beat, at }: Place): Schemas['SheetPlace'] => ({ bar: bar + 1, beat, at: at ? `${at.numerator}/${at.denominator}` : null });

export function sheetIn(root: SheetRoot, arrangement: Arrangement, way: Way): SheetRoot {
    const { variant, own, named, key } = reading(arrangement, way);
    if (own) return root;
    const keyed = (value: Schemas['SheetKey']) => { const { tonic, isMinor } = SheetKey.parse(key(value)); return { tonic, isMinor }; };
    const chords = [...variant.chords].sort((a, b) => orderOf(a.place) - orderOf(b.place));
    const struck = new Set(arrangement.variants[0]!.chords.map(chord => orderOf(chord.place).toFixed(5)));
    const node = (chord: Chord, place: Schemas['SheetPlace']): SheetNode => {
        const [degree, bassDegree] = chord.degree?.split(' / ') ?? [];
        return { nodeChord: { degree, bassDegree, place, children: [{ nodeText: { text: named(chord) } }] } } as SheetNode;
    };

    // the places the text has chords at, in the text's order
    const written = root.children.filter(child => child.nodeChord?.place && /^[A-G]/.test(textOf(child))).map(child => sheetOrder(child.nodeChord!.place!));
    let nth = 0;
    /** What stands in the place of the text's n-th chord: the variant's chords from it to the text's next one. */
    const instead = (place: Schemas['SheetPlace']): SheetNode[] => {
        const i = nth++, from = i ? written[i]! : -Infinity, to = written[i + 1] ?? Infinity;
        // (a chord struck before and written here again)
        const held = struck.has(written[i]!.toFixed(5)) ? undefined : chords.filter(chord => orderOf(chord.place) <= written[i]! + SAME).pop();
        const here = chords.filter(chord => orderOf(chord.place) >= from - SAME && orderOf(chord.place) < to - SAME);
        return [
            ...(held && !here.some(chord => Math.abs(orderOf(chord.place) - written[i]!) < SAME) ? [node(held, place)] : []),
            ...here.map(chord => node(chord, sheetPlace(chord.place))),
        ];
    };

    // row by row: over words a chord keeps its column, or goes on after the one before it; with no words under them they
    // stand one after another
    const children: SheetNode[] = [];
    let row: SheetNode[] = [];
    const endRow = (over: boolean) => {
        if (!row.some(child => child.nodeChord)) children.push(...row);
        else {
            let was = 0, now = 0;
            const put = (child: SheetNode, width: number) => {
                const gap = Math.max(over ? was - now : 0, now && children.at(-1)?.nodeChord ? 1 : 0);
                if (gap > 0) children.push({ nodeText: { text: ' '.repeat(gap) } } as SheetNode);
                children.push(child);
                now += Math.max(0, gap) + width;
            };
            for (const child of row) {
                const width = Array.from(textOf(child)).length, place = child.nodeChord?.place;
                if (place && /^[A-G]/.test(textOf(child))) for (const one of instead(place)) put(one, Array.from(textOf(one)).length);
                else if (!(child.nodeText && !child.nodeText.text.trim())) put(child, width);
                was += width;
            }
        }
        row = [];
    };
    const isEnd = (child: SheetNode | undefined) => child?.nodeText?.text === '\n';
    /** Whether the row after this one has words, and no chords. */
    const wordsAfter = (end: number) => {
        const next = root.children.slice(end + 1), to = next.findIndex(isEnd), under = to < 0 ? next : next.slice(0, to);
        return under.some(child => textOf(child).trim()) && !under.some(child => child.nodeChord);
    };
    root.children.forEach((child, i) => {
        if (isEnd(child)) { endRow(wordsAfter(i)); children.push(child); }
        else row.push(child.nodeMark?.key ? { ...child, nodeMark: { ...child.nodeMark, key: keyed(child.nodeMark.key) } } : child);
    });
    endRow(false);
    return { ...root, keys: root.keys?.map(keyed), children };
}
