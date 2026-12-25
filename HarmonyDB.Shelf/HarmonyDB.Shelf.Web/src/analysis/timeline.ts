// A song's time line, made of its arrangement read the way it is (views/arrangement/wayOf.ts): its bars with the marks in
// force in them, the chords of the variant with their times, its parts.
//
//   timelineOf(arrangement, duration, way) → Timeline      duration: the recording's, seconds; null: not known
//
// A key or a tempo is a whole bar's here: one that comes inside a bar is the next bar's.

import type { Schemas } from '../api/client';
import { SheetKey } from '../lib/representations';
import { into, noteOf, orderOf, pitchOf, timeOf, type Arrangement, type NoteValue, type Place } from './views/arrangement/read';
import { reading } from './views/arrangement/readings';
import type { Way } from './views/arrangement/wayOf';

export interface TimelineBar {
    start: number;
    /** where the next bar begins; for the last bar, where the music ends */
    end: number;
    beats: number[];
    timeSignature: string;
    /** as a musician marks it; null in a free bar or when not known */
    tempo: { bpm: number; beatUnit: NoteValue } | null;
    key: string | null;
    /** the beats that are held, counted from 1 */
    fermatas: number[];
}
export interface TimelineChord {
    start: number;
    /** when the next one begins, or the music ends */
    end: number;
    kind: 'chord' | 'noChord' | 'stop';
    /** null: no chord, a stop */
    name: string | null;
    degree: string | null;
    place: Place;
    pitches: number[];
    /** the pitches spelled; null where the chord is named otherwise than it sounds */
    writtenNotes: string[] | null;
}
export interface TimelineSection { start: number; end: number; name: string | null; label: Schemas['SourceV2SectionLabel'] | null }
export interface Timeline { duration: number; bars: TimelineBar[]; chords: TimelineChord[]; sections: TimelineSection[] }

export function timelineOf(arrangement: Arrangement, duration: number | null, way: Way): Timeline {
    const { variant, fingering, named, key } = reading(arrangement, way), { end } = arrangement;
    const time = (place: Place) => timeOf(arrangement, place);
    /** What is in force once the marks up to here have come: those at the bar's beginning, or all of it. */
    const last = <T extends { beat: number; at?: Place['at'] }>(marks: T[], begun: boolean) => marks.filter(mark => !begun || (mark.beat === 1 && !into(mark))).at(-1);

    let meter = '4/4', inKey: string | null = null, bpm: number | null = null;
    const bars = arrangement.bars.map((bar, i): TimelineBar => {
        meter = bar.timeSignature ?? meter;
        const take = (begun: boolean) => {
            const mark = last(bar.keys, begun);
            if (mark) inKey = mark.key ?? null;
            bpm = last(bar.tempos, begun)?.bpm ?? bpm;
        };
        take(true);
        const made = {
            start: bar.beats[0]!, end: arrangement.bars[i + 1]?.beats[0] ?? end, beats: bar.beats, timeSignature: meter,
            tempo: bpm === null || meter === 'free' ? null : { bpm, beatUnit: noteOf(meter) },
            key: inKey && key(SheetKey.parse(inKey)), fermatas: bar.fermatas,
        };
        take(false);
        return made;
    });

    const chords = [
        ...variant.chords.map(chord => ({
            place: chord.place, kind: 'chord' as const, name: named(chord), degree: chord.degree ?? null, pitches: chord.notes.map(pitchOf),
            writtenNotes: fingering ? null : chord.notes,
        })),
        ...arrangement.silences.map(silence => ({ place: silence.from, kind: silence.kind, name: null, degree: null, pitches: [], writtenNotes: null })),
    ].sort((one, other) => orderOf(one.place) - orderOf(other.place));

    return {
        duration: duration ?? end, bars,
        chords: chords.map((chord, i) => ({ ...chord, start: time(chord.place), end: chords[i + 1] ? time(chords[i + 1]!.place) : end })),
        sections: arrangement.sections.map(({ place, name, label }, i, { [i + 1]: next }) => ({ start: time(place), end: next ? time(next.place) : end, name: name ?? null, label: label ?? null })),
    };
}
