// How a chord of a song is taken: on the guitar by the shapes its arrangement writes, on the piano by the notes it writes.
// Of the arrangement's variants one is chosen, and of the variant's ways to take the chords on the guitar one (the shelf's Way).
//
//   chordAt(arrangement, way, '[!0!]m7', 12.4, view)    // the chord the page, read so, shows by this data, nearest to that time
//   chordOver(arrangement, '[!1!]m', 12.4)              // the chord of the recording that sounds then, if it is on this root
//   soundingAt(arrangement, variant, chord)             // what another variant has in its place
//   takenAs(chord, fingering, view)                     // its shape { name, frets }; null: none is written
//   allTaken(arrangement, way, instrument, view)        // every chord of the song so, one after another, named as the page has it

import { chordData, chordName, chordNameHtml } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/chords/view';
import { orderOf, pitchOf, timeOf, type Arrangement, type Fingering as Taken, type Variant } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/arrangement/read';
import { capoAt } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/arrangement/readings';
import { chosen, type Way } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/arrangement/wayOf';
import { RepresentationSettings, type Schemas } from '../shelf.ts';
import type { Fingering } from './Fingerings.tsx';

export type { Arrangement, Taken, Variant };
export type Chord = Schemas['SourceV2ArrangementChord'];

export type Instrument = 'guitar' | 'piano';

const SAME = 1e-6;
/** The score's time and the arrangement's for one moment differ by less, seconds. */
const JUST = 0.03;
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

/** The settings the page, read so, names a chord under: behind a capo, as the fingers take it. */
function shownIn(arrangement: Arrangement, way: Way, view: RepresentationSettings): (chord: Chord) => RepresentationSettings {
    const { fingering } = chosen(arrangement, way);
    return chord => view.with({ transpose: view.transpose - capoAt(fingering, chord.place) });
}

export function chordAt(arrangement: Arrangement, way: Way, data: string, time: number, view: RepresentationSettings): Chord | null {
    const { variant } = chosen(arrangement, way), named = shownIn(arrangement, way, view);
    const shown = (chord: Chord) => chordData(chord.name, named(chord));
    const far = (chord: Chord) => Math.abs(timeOf(arrangement, chord.place) - time);
    const same = variant.chords.filter(chord => sounds(shown(chord)) === sounds(data));
    return same.reduce<Chord | null>((nearest, chord) => (nearest && far(nearest) <= far(chord) ? nearest : chord), null);
}

/** (a score names a chord its own way: "Cmaj7", "CM7"; it is the arrangement's by its time and its root) */
export function chordOver(arrangement: Arrangement, recorded: string, time: number): Chord | null {
    const root = (data: string) => /^\[!\d+/.exec(data)?.[0];
    const last = arrangement.variants[0]!.chords.reduce<{ chord: Chord; at: number } | null>((last, chord) => {
        const at = timeOf(arrangement, chord.place);
        return at <= time + JUST && (!last || at >= last.at) ? { chord, at } : last;
    }, null);
    return last && root(chordData(last.chord.name, asWritten)) === root(recorded) ? last.chord : null;
}

export function soundingAt(variant: Variant, chord: Chord): Chord | null {
    return variant.chords.filter(one => orderOf(one.place) <= orderOf(chord.place) + SAME).reduce<Chord | null>((last, one) => (last && orderOf(last.place) > orderOf(one.place) ? last : one), null);
}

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

/** `name`: as the page draws it (HTML); `by`: the chord it is there, where that has another name; null: the same. */
export interface Listed { name: string; by: string | null; shape: Fingering | null; pitches: number[] }

export function allTaken(arrangement: Arrangement, way: Way, instrument: Instrument, view: RepresentationSettings): Listed[] {
    const variant = variantOf(arrangement, way.variant), fingering = instrument === 'guitar' ? guitarOf(variant, way.fingering) : null;
    const named = shownIn(arrangement, way, view);
    const found = new Map<string, Listed>();
    for (const chord of variant.chords) {
        const shown = chordName(chord.name, named(chord)), shape = fingering && takenAs(chord, fingering, view);
        const is = shape ? shape.name : fingering ? shown : chordName(chord.name, view);
        // (on the piano a chord is listed once, by the notes it first sounds with)
        const key = `${shown} ${is} ${shape?.frets.join(' ') ?? ''}`;
        if (!found.has(key)) found.set(key, { name: chordNameHtml(chord.name, named(chord)), by: is === shown ? null : is, shape, pitches: pitchesOf(chord, view) });
    }
    return [...found.values()];
}
