// What a song's chords are shown in: the key, the capo, flats or sharps, simplified or not, degrees.

import { RepresentationSettings, type NoteAlteration } from '../shelf.ts';

export interface Shown {
    /** semitones from the recording's key, −6…6 */
    tone: number;
    /** the fret the capo is on where no way of the arrangement has it (capo.ts); 0: none, or that way's */
    capo: number;
    /** null: as they are written */
    alteration: NoteAlteration | null;
    /** Cb as B, C## as D */
    simple: boolean;
    degrees: boolean;
}
export const asRecorded: Shown = { tone: 0, capo: 0, alteration: null, simple: false, degrees: false };

export const LAST_FRET = 11;
/** The same key within half an octave of the recording's. */
export const near = (semitones: number) => ((semitones % 12) + 18) % 12 - 6;

/** By how many semitones the chords are moved in the end: with a capo, those the fingers take. */
export const movedBy = ({ tone, capo }: Shown) => near(tone - capo);

/** The chords as they are played. */
export function settingsOf(shown: Shown): RepresentationSettings {
    const { alteration, simple, degrees } = shown;
    return new RepresentationSettings(
        { transpose: movedBy(shown), alteration },
        { showDegrees: degrees, chordSuperscripts: true, showNotesAsWritten: alteration === null && !simple, simplifyDoubles: simple },
    );
}
