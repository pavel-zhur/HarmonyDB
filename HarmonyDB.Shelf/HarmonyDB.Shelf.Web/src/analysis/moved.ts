// An analysis in another key: its score written there, its notes, the names of its keys.
//
//   movedScore(xml, semitones, alteration)     the MusicXML transposed: its keys, its notes, its chord symbols
//   movedNotes(notes, semitones)                 the notes heard, moved (the drums are not)
//   movedKey('G', 1, null) → 'Ab'                a key's name there
//
// Names go by the line of fifths (… Bb F C G D A E B F# …): a transposition moves every name along it by as much as it
// moves the key, so that a note keeps its place in the scale. Of the keys that sound alike the one with fewer signs is
// taken, or the one with the signs asked for (`alteration`), while it has no more than seven.

import type { Notes } from '../data/analysis';
import { NoteAlteration } from '../lib/common/HarmonyDB.Common/NoteAlteration';

const LINE = 'FCGDAEB';
const NATURAL: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const mod = (n: number, m: number) => ((n % m) + m) % m;

export interface Name { step: string; alter: number }

/** A name's place on the line of fifths: C is 0, G 1, F −1, F# 6. */
export const placeOf = ({ step, alter }: Name) => LINE.indexOf(step) - 1 + 7 * alter;

/** The name at a place; past double signs, the one that sounds the same with fewer. */
export function nameAt(place: number): Name {
    const alter = Math.floor((place + 1) / 7);
    if (Math.abs(alter) > 2) return nameAt(place - 12 * Math.sign(alter));
    return { step: LINE[mod(place + 1, 7)]!, alter };
}

/** How far along the line a key with so many signs (sharps; flats below zero) moves. */
export function moveOf(signs: number, semitones: number, alteration: NoteAlteration | null): number {
    const near = mod(signs + 7 * semitones + 5, 12) - 5;                 // −5…6
    const others = [near, near - 12, near + 12].filter(one => Math.abs(one) <= 7);
    const asked = others.find(one => (alteration === NoteAlteration.Flat ? one < 0 : alteration === NoteAlteration.Sharp ? one > 0 : false));
    return (asked ?? near) - signs;
}

export function movedKey(key: string, semitones: number, alteration: NoteAlteration | null): string {
    const [, step = 'C', signs = '', minor = ''] = /^([A-G])(#*|b*)(m?)$/.exec(key) ?? [];
    const place = placeOf({ step, alter: signs.startsWith('b') ? -signs.length : signs.length });
    const moved = nameAt(place + moveOf(minor ? place - 3 : place, semitones, alteration));
    return moved.step + (moved.alter < 0 ? 'b' : '#').repeat(Math.abs(moved.alter)) + minor;
}

/** The octave a name is written in for a MIDI note: Cb4 is the B under C4. */
export const octaveOf = (midi: number, { step, alter }: Name) => (midi - alter - NATURAL[step]!) / 12 - 1;

export function movedNotes(notes: Notes, semitones: number): Notes {
    if (!semitones) return notes;
    return { ...notes, parts: notes.parts.map(part => ({ ...part, notes: part.notes.map(note => ({ ...note, pitch: note.pitch + semitones })) })) };
}

export function movedScore(xml: string, semitones: number, alteration: NoteAlteration | null): string {
    if (!semitones) return xml;
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const child = (element: Element, name: string) => [...element.children].find(one => one.localName === name);
    const numberIn = (element: Element, name: string) => Number(child(element, name)?.textContent ?? 0);

    /** A name in its elements (<step>, <alter>; of a chord symbol <root-step>, <root-alter> …), moved. */
    const rename = (element: Element, prefix: string, move: number): Name => {
        const step = child(element, `${prefix}step`)!, alter = child(element, `${prefix}alter`);
        const name = nameAt(placeOf({ step: step.textContent!.trim(), alter: Number(alter?.textContent ?? 0) }) + move);
        step.textContent = name.step;
        // (what the chord symbol calls its root itself would be the old name)
        step.removeAttribute('text');
        alter?.remove();
        if (name.alter) {
            const written = doc.createElementNS(element.namespaceURI, `${prefix}alter`);
            written.textContent = String(name.alter);
            step.after(written);
        }
        return name;
    };

    for (const part of doc.querySelectorAll('part')) {
        let move = moveOf(0, semitones, alteration);
        for (const element of part.querySelectorAll('key, pitch, harmony, accidental')) {
            if (element.localName === 'key') {
                const signs = child(element, 'fifths');
                if (!signs) continue;
                move = moveOf(Number(signs.textContent), semitones, alteration);
                signs.textContent = String(Number(signs.textContent) + move);
            } else if (element.localName === 'pitch') {
                const midi = 12 * (numberIn(element, 'octave') + 1) + NATURAL[child(element, 'step')!.textContent!.trim()]! + numberIn(element, 'alter') + semitones;
                const name = rename(element, '', move);
                child(element, 'octave')!.textContent = String(octaveOf(midi, name));
            } else if (element.localName === 'harmony') {
                for (const [holder, prefix] of [['root', 'root-'], ['bass', 'bass-']] as const) {
                    const named = child(element, holder);
                    if (named) rename(named, prefix, move);
                }
            } else element.remove();        // (a sign written for the old key: the engraver sets those the new one needs)
        }
    }
    return new XMLSerializer().serializeToString(doc);
}

