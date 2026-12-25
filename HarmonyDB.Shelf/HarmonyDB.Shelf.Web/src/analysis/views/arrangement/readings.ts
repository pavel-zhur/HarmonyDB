// The way an arrangement is read (wayOf.ts), for the views made of it: whose chords there are, and how the chords and the
// keys are named — behind a capo, as they are taken.
//
//   reading(arrangement, way)     // { variant, fingering, named(chord), key(key) }
//   capoAt(fingering, place)      // the fret the capo is on there

import { chordName, keyName } from '../../../chords/names';
import { RepresentationSettings } from '../../../lib/representations';
import { orderOf, type Arrangement, type Fingering, type Place } from './read';
import { chosen, type Way } from './wayOf';

const SAME = 1e-6;

/** The fret the capo is on at a place. */
export const capoAt = (fingering: Fingering | null, place: Place): number =>
    fingering?.capoChanges.filter(move => orderOf(move.place) <= orderOf(place) + SAME).pop()?.capo ?? fingering?.capo ?? 0;

const behind = (capo: number) => new RepresentationSettings({ transpose: -capo });

export function reading(arrangement: Arrangement, way: Way) {
    const { variant, fingering } = chosen(arrangement, way);
    // (where the capo moves in the song the keys are told as they sound)
    const keys = behind(fingering && !fingering.capoChanges.length ? fingering.capo : 0);
    return {
        variant, fingering,
        named: (chord: { name: string; place: Place }) => { const capo = capoAt(fingering, chord.place); return capo ? chordName(chord.name, behind(capo)) : chord.name; },
        key: (key: { tonic: string; isMinor: boolean }) => (keys.transpose ? keyName(key, keys) : key.tonic + (key.isMinor ? 'm' : '')),
    };
}
