// A chord of an analysis's chord sheet and its chord in the analysis's time line: the same place.
//
//   timelineChordAt(chords, place) → the time line's chord at the sheet chord's place, or null
//
// The sheet counts its bars from 1 (SheetPlace: bar, beat, `at` a fraction of the beat, none on the beat); the time line
// counts its bars from 0 (an index into its bars: bar, beat from 1, `at` a fraction or none). They are one place when
// the sheet's bar is the time line's bar + 1, the beats are the same, and the fractions are equal (none is 0). A time is
// not used: two chords may be near in time, a place is exact.

import type { TimelineChord } from '../data/analysis';
import type { SheetPlace } from '../lib/representations';

export function timelineChordAt(chords: readonly TimelineChord[], place: SheetPlace): TimelineChord | null {
    const fraction = place.fraction;
    if (fraction === null) return null;
    return chords.find(c => {
        if (!c.place || c.place.bar + 1 !== place.bar || c.place.beat !== place.beat) return false;
        const at = c.place.at ?? { numerator: 0, denominator: 1 };
        return at.numerator * fraction.denominator === fraction.numerator * at.denominator;
    }) ?? null;
}
