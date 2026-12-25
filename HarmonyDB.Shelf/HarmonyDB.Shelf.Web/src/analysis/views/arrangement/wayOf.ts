// The way an arrangement is read: which of its variants (as on the recording, simpler), and how its chords are taken — as
// they sound, or behind a capo. Chosen by Ways.tsx.
//
//   chosen(arrangement, way)   // { variant, taken: the ways with a capo, fingering: the one chosen }
//   behindCapo(arrangement, way, 3)   // the way of the same variant with its capo there (one that stays there, if it can be); null: there is none

import type { Arrangement } from './read';

/** null: the first variant; the chords as they sound. */
export interface Way { variant: string | null; fingering: string | null }
export const asWritten: Way = { variant: null, fingering: null };

export function chosen(arrangement: Arrangement, way: Way) {
    const variant = arrangement.variants.find(one => one.id === way.variant) ?? arrangement.variants[0]!;
    // (a way to take the chords is offered where it has a capo: without one they are written as they sound)
    const taken = variant.fingerings.filter(one => one.capo || one.capoChanges.length);
    return { variant, taken, fingering: taken.find(one => one.id === way.fingering) ?? null };
}

export function behindCapo(arrangement: Arrangement, way: Way, fret: number): Way | null {
    const there = chosen(arrangement, way).taken.filter(one => fret > 0 && one.capo === fret);
    const one = there.find(one => !one.capoChanges.length) ?? there[0];
    return one ? { ...way, fingering: one.id } : null;
}

export const hasWays = (arrangement: Arrangement): boolean => arrangement.variants.length > 1 || chosen(arrangement, asWritten).taken.length > 0;
