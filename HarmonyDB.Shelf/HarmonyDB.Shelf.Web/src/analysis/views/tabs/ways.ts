// How the song's chords are taken on the guitar, for the tabs to take their notes alike.

import { orderOf, pitchOf, timeOf, type Arrangement } from '../arrangement/read';
import type { ChordsWay } from './tabs';

/** The ways the recording's chords are taken on the guitar, as the arrangement tells them. */
export function waysOf(arrangement: Arrangement | null): ChordsWay[] {
    const variant = arrangement?.variants[0];
    if (!arrangement || !variant) return [];
    return variant.fingerings.filter(one => one.instrument === 'guitar' && !one.transpose).map(({ id, tuning, capo, shapes }) => {
        const chords = [...variant.chords].sort((a, b) => orderOf(a.place) - orderOf(b.place)).map(chord => {
            const shape = shapes[chord.shapes[id] ?? ''];
            return { time: timeOf(arrangement, chord.place), frets: shape ? shape.map(fret => (fret < 0 ? -1 : fret + capo)) : null };
        });
        const shapeAt = (seconds: number) => {
            let from = 0, to = chords.length;
            while (from < to) {
                const middle = (from + to) >> 1;
                if (chords[middle]!.time <= seconds) from = middle + 1;
                else to = middle;
            }
            return chords[from - 1]?.frets ?? null;
        };
        return { strings: tuning.map(pitchOf), capo, shapeAt };
    });
}
