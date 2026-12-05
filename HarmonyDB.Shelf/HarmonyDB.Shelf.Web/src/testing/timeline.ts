// A made-up time line for the tests of the analysis's views: bars of one second a beat, chords at their places.

import type { Timeline, TimelineChord, TimelineSection } from '../data/analysis';

export interface MadeBar { meter: string; beats: number; fermatas?: number[] }
export interface MadeChord {
    /** the name; null with `kind` "noChord" or "stop" */
    name: string | null;
    kind?: TimelineChord['symbol']['kind'];
    /** the bar, counted from 0, and the beat from 1; `at` a fraction of the beat */
    bar: number;
    beat: number;
    at?: [number, number];
    pitches?: number[];
    degree?: string;
}

export function madeTimeline(bars: MadeBar[], chords: MadeChord[], sections: { from: number; to: number; name: string; label?: TimelineSection['label'] }[] = []): Timeline {
    let t = 0;
    const made = bars.map(bar => {
        const beats = Array.from({ length: bar.beats }, (_, k) => t + k);
        const start = t;
        t += bar.beats;
        return { start, end: t, beats, timeSignature: bar.meter, fermatas: bar.fermatas ?? [], tempo: { bpm: 60, beatUnit: { denominator: 4, dotted: false } } };
    });
    const timeOf = (c: MadeChord) => made[c.bar]!.beats[c.beat - 1]! + (c.at ? c.at[0] / c.at[1] : 0);
    const timed = chords.map((c, i) => ({
        start: timeOf(c),
        end: i + 1 < chords.length ? timeOf(chords[i + 1]!) : t,
        symbol: { kind: c.kind ?? 'chord', name: c.name },
        degree: c.degree ?? null,
        place: { bar: c.bar, beat: c.beat, ...(c.at ? { at: { numerator: c.at[0], denominator: c.at[1] } } : {}) },
        pitches: c.pitches ?? [],
        fingerings: [],
    }));
    return {
        duration: t,
        keys: [{ key: 'C', start: 0, end: t }],
        bars: made,
        chords: timed,
        sections: sections.map(s => ({ start: made[s.from]!.start, end: made[s.to - 1]!.end, name: s.name, label: s.label ?? 'verse' })),
    } as Timeline;
}
