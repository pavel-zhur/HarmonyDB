// A chord of an analysis's chord sheet and its chord in the analysis's time line: the one sounding at the same place.
//
//   timelineChordAt(timeline, place) → the time line's chord sounding at the sheet chord's place, or null
//
// The sheet counts its bars from 1 (SheetPlace: bar, beat, `at` a fraction of the beat, none on the beat); the time line
// counts its bars from 0 (an index into its bars: bar, beat from 1, `at` a fraction or none). A sheet's bar is the time
// line's bar + 1, at the same beat and fraction (none is 0). The chord sounding there is the one that begins there, or
// else the last one begun before it: a time line's chord lasts until the next begins, the last one until the music
// ends, so a place past the time line's bars has none. A time is not used: two chords may be near in time, a place is
// exact.

import type { Timeline, TimelineChord } from '../data/analysis';
import type { SheetPlace } from '../lib/representations';

/** Whether a time line's chord begins at a sheet's place or before it. */
function begunBy(at: NonNullable<TimelineChord['place']>, place: SheetPlace, fraction: { numerator: number; denominator: number }): boolean {
    if (at.bar + 1 !== place.bar) return at.bar + 1 < place.bar;
    if (at.beat !== place.beat) return at.beat < place.beat;
    const into = at.at ?? { numerator: 0, denominator: 1 };
    return into.numerator * fraction.denominator <= fraction.numerator * into.denominator;
}

export function timelineChordAt(timeline: Pick<Timeline, 'bars' | 'chords'>, place: SheetPlace): TimelineChord | null {
    const fraction = place.fraction, bar = timeline.bars[place.bar - 1];
    if (fraction === null || !bar || place.beat < 1 || place.beat > bar.beats.length) return null;
    let sounding: TimelineChord | null = null;
    // (the chords in the order they begin)
    for (const chord of timeline.chords) {
        if (!chord.place) continue;
        if (!begunBy(chord.place, place, fraction)) break;
        sounding = chord;
    }
    return sounding;
}
