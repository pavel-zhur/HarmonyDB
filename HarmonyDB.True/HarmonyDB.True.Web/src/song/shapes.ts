// How a chord of a song is taken: on the guitar by the shapes its arrangement writes, on the piano by the notes it writes.
// Of the arrangement's variants one is chosen, and of the variant's ways to take the chords on the guitar one (a Way).
//
//   chordAt(arrangement, 'v1', '[!0!]m7', 12.4, view)   // the variant's chord by this data (as the page shows it) nearest to that time
//   soundingAt(arrangement, variant, chord)             // what another variant has in its place
//   takenAs(chord, fingering, view)                     // its shape { name, frets }; null: none is written
//   allTaken(arrangement, way, view)                    // every chord of the song so, one after another

import { chordData, chordName } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/chords/view';
import { orderOf, pitchOf, timeOf, type Arrangement, type Fingering as Taken, type Variant } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/arrangement/read';
import { RepresentationSettings, type Schemas } from '../shelf.ts';
import type { Fingering } from './Fingerings.tsx';

export type { Arrangement, Taken, Variant };
export type Chord = Schemas['SourceV2ArrangementChord'];

export interface Way { instrument: 'guitar' | 'piano'; variant: string; fingering: string | null }

const SAME = 1e-6;
const asWritten = new RepresentationSettings();
/** A chord whatever its notes are called: C#7 and Db7 are one. */
const sounds = (data: string) => data.replace(/[#b]!\]/g, '!]');
/** A shape's name is the chord the fingers take, and may say after it which of its shapes it is: "G6, open". */
const chordOf = (shape: string) => /^[^\s,]+/.exec(shape)?.[0] ?? '';

export const variantOf = (arrangement: Arrangement, id: string | null): Variant => arrangement.variants.find(one => one.id === id) ?? arrangement.variants[0]!;
export const guitars = (variant: Variant): Taken[] => variant.fingerings.filter(one => one.instrument === 'guitar');

const STRINGS = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'].map(pitchOf);
export const tunedAsUsual = ({ tuning }: Taken): boolean => tuning.length === STRINGS.length && tuning.every((note, i) => pitchOf(note) === STRINGS[i]);
/** The way to take a variant's chords: the one asked for, or on a guitar as it is, or the first there is. */
export function guitarOf(variant: Variant, id: string | null): Taken | null {
    const all = guitars(variant);
    return all.find(one => one.id === id) ?? all.find(one => tunedAsUsual(one) && !one.capo && !one.capoChanges.length) ?? all[0] ?? null;
}

export function chordAt(arrangement: Arrangement, variantId: string | null, data: string, time: number, view: RepresentationSettings): Chord | null {
    const far = (chord: Chord) => Math.abs(timeOf(arrangement, chord.place) - time);
    const same = variantOf(arrangement, variantId).chords.filter(chord => sounds(chordData(chord.name, view)) === sounds(data));
    return same.reduce<Chord | null>((nearest, chord) => (nearest && far(nearest) <= far(chord) ? nearest : chord), null);
}

export function soundingAt(variant: Variant, chord: Chord): Chord | null {
    return variant.chords.filter(one => orderOf(one.place) <= orderOf(chord.place) + SAME).reduce<Chord | null>((last, one) => (last && orderOf(last.place) > orderOf(one.place) ? last : one), null);
}

/** The fret the capo is on at the chord. */
export const capoAt = (fingering: Taken, chord: Chord): number =>
    fingering.capoChanges.filter(move => orderOf(move.place) <= orderOf(chord.place) + SAME).pop()?.capo ?? fingering.capo;

/** In another key the chord's shape is another: the one the arrangement has for the chord it has become, if it has it. */
export function takenAs(chord: Chord, fingering: Taken, view: RepresentationSettings): Fingering | null {
    const written = chord.shapes[fingering.id];
    if (!written) return null;
    const becomes = sounds(chordData(chordOf(written), view));
    const shape = view.transpose === 0 ? written : Object.keys(fingering.shapes).find(one => sounds(chordData(chordOf(one), asWritten)) === becomes);
    const frets = shape && fingering.shapes[shape];
    return frets ? { name: chordName(chordOf(written), view), frets: frets.map(fret => (fret < 0 ? null : fret)) } : null;
}

export const pitchesOf = (chord: Chord, view: RepresentationSettings): number[] => chord.notes.map(note => pitchOf(note) + view.transpose);

export interface Listed { name: string; shape: Fingering | null; pitches: number[] }

export function allTaken(arrangement: Arrangement, way: Way, view: RepresentationSettings): Listed[] {
    const variant = variantOf(arrangement, way.variant), fingering = way.instrument === 'guitar' ? guitarOf(variant, way.fingering) : null;
    const found = new Map<string, Listed>();
    for (const chord of variant.chords) {
        const name = chordName(chord.name, view), shape = fingering && takenAs(chord, fingering, view);
        // (on the piano a chord is listed once, by the notes it first sounds with)
        const key = `${name} ${shape?.name ?? ''} ${shape?.frets.join(' ') ?? ''}`;
        if (!found.has(key)) found.set(key, { name, shape, pitches: pitchesOf(chord, view) });
    }
    return [...found.values()];
}
