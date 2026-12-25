// What a song's time line holds: its bars with the marks in force in them, its chords with their times, its parts.

import type { Schemas } from '../api/client';
import type { NoteValue } from './views/arrangement/read';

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
    kind: 'chord' | Schemas['SourceV2ChordSymbolKind'];
    /** null: no chord, a stop */
    name: string | null;
    degree: string | null;
    place: Schemas['SourceV2ChordPlace'];
    pitches: number[];
    /** the pitches spelled; null where the chord is named otherwise than it sounds */
    writtenNotes: string[] | null;
}
export interface TimelineSection { start: number; end: number; name: string; label: Schemas['SourceV2SectionLabel'] | null }
export interface Timeline { duration: number; bars: TimelineBar[]; chords: TimelineChord[]; sections: TimelineSection[] }
