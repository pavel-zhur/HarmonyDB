// The piece as iReal Pro's own text: a link (irealb://…) the app opens. It says what the iReal Pro view draws (ireal.ts,
// writtenBars): a cell to a beat, a slash where the chord before goes on, a part with its section's mark. A passage played
// over again at once stands in repeat signs, a bar the same as the one before it as "x".
//
//   irealText(piece, { title, artists, name })   name: how a chord and a key are named ("F#m7" → "Gm7" a semitone up)
//
// The text (iReal Pro's page "Custom Chord Chart Protocol" gives its signs):
//   Title=Composer==Style=Key==1r34LbKcu7<the chords, scrambled>==BPM=Repeats
// T44 the meter, *A a section's mark, [ ] its bar lines, { } a repeat's, | a bar line, Z the end, p a slash, n no chord,
// <…> words over a bar; a space is a cell with nothing new, a comma parts two chords in neighbouring cells.

import type { Piece } from '../piece';
import { passagesOf } from './passages';
import { IREAL_ROOTS, writtenBars, type Cell, type Entry, type WrittenBar } from './ireal';

/** The kinds of chords and iReal Pro's quality for each: the one with the same notes, or else with the most of them and none added. */
const QUALITIES: Record<string, string> = Object.fromEntries((
    ': m:- dim:o aug:+ sus2:2 sus4:sus m6:-6 6:6 m7:-7 m7b5:h7 7:7 M7:^7 add9:add9 dim7:o7 5:5 -5:7b5 7#5:7#5 7b5:7b5 7b9:7b9 7#9:7#9 mM7:-^7 7sus2:2 7sus4:7sus '
    + 'm9:-9 9:9 M9:^9 11:11 add11:maj(add4) madd9:- 13:13 madd11:min(add4) add#11: madd#11:- 6sus2:2 6sus4:sus 69:69 m69:-69 M7sus2:2 M7sus4:sus m7add11:-7 '
    + '7add11:7susadd3 7add#11:7#11 7addb13:7b13 m7add13:-7 7add13:7(add13) M7b5:maj7b5 M7#5:^7#5 mM9:-^9 9sus4:9sus m9b5:h9 m7b9:-7 9b5:9b5 9#5:9#5 M11:^9 '
    + 'm11:-11 mM11:min^11 M13:^13 m13:min13 mM13:min^13 13#5:9#5 13b5:9b5 13b9:13b9 9#11:9#11 13#11:13#11 13#9:13#9 9addb13:7b13 7b9addb13:7b9b13 '
    + '7#9addb13:7#9 7b9add#11:7b9#11 7#9add#11:7#9#11 7#9addb9:7b9#9 7b5b9:7b9b5 7b5#9:7#9b5 7#5b9:7b9#5 7#5#9:7#9#5 7b9sus4:7b9sus 13sus4:13sus '
    + '7sus4addb13:7b13sus sus4add9:sus M7add#11:^7#11 M9#11:^9#11 M13#11:maj13#11 69add#11:69 m#5:-#5 m11b5:h9 mM7b5:o m7addb13:min7b6 m9addb13:min9b6 maddb13:-b6 '
    + '7b13:7b13 7#11:7#11 7b9b13:7b9b13 +:+ aug(b9):+ add9add11:add9'
).split(' ').map(one => one.split(':')));

const KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B', 'A-', 'Bb-', 'B-', 'C-', 'C#-', 'D-', 'Eb-', 'E-', 'F-', 'F#-', 'G-', 'G#-'];
const PITCH: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

const pitchOf = (note: string) => (((PITCH[note[0]!]! + (note[1] === 'b' ? 1 - note.length : note.length - 1)) % 12) + 12) % 12;
/** A note as iReal Pro writes a root or a bass: Cb, E# and double signs as the note of the same pitch. */
const noteText = (note: string) => (IREAL_ROOTS.includes(note) ? note : (note[1] === 'b' ? FLAT : SHARP)[pitchOf(note)]!);

function keyText(key: string | null): string {
    if (!key) return '';
    const minor = key.endsWith('m') ? '-' : '', note = minor ? key.slice(0, -1) : key;
    return [note, SHARP[pitchOf(note)]!, FLAT[pitchOf(note)]!].map(one => one + minor).find(one => KEYS.includes(one)) ?? '';
}

export function chordText(name: string): string {
    const [, root = 'C', kind = '', bass] = /^([A-G](?:#+|b+)?)([^/]*)(?:\/([A-G](?:#+|b+)?))?$/.exec(name) ?? [];
    // (a kind iReal Pro has nothing for: the triad on its root)
    return noteText(root) + (QUALITIES[kind] ?? (/^m(?!aj)/.test(kind) ? '-' : '')) + (bass ? `/${noteText(bass)}` : '');
}

/** iReal Pro's scrambling: fifty characters at a time, some of them changing places end for end. */
export function scrambled(text: string): string {
    let out = '';
    for (; text.length > 51; text = text.slice(50)) {
        const part = [...text.slice(0, 50)];
        for (const [from, to] of [[0, 5], [10, 24]] as const) for (let i = from; i < to; i++) [part[i], part[49 - i]] = [part[49 - i]!, part[i]!];
        out += part.join('');
    }
    return out + text;
}

const MARKS: Record<string, string> = { intro: 'i', verse: 'V', chorus: 'C', bridge: 'B' };

function music(piece: Piece, name: (chord: string) => string): string {
    const entry = (one: Entry) => (one.chord ? chordText(name(one.name)) : 'n');
    const cell = (one: Cell) => (one === null ? ' ' : one === 'slash' ? 'p' : (one.fermata ? 'f' : '') + entry(one));
    const cells = (bar: WrittenBar) => bar.cells.map(cell).reduce((all, one, i, list) => all + (i && one !== ' ' && list[i - 1] !== ' ' ? ',' : '') + one, '');
    const said = (bar: WrittenBar) => (bar.left.length ? `<also ${bar.left.map(one => (one.chord ? name(one.name) : 'N.C.')).join(', ')}>` : '');
    const text = (bar: WrittenBar) => said(bar) + (bar.fermata ? 'f' : '') + cells(bar);

    const bars = writtenBars(piece), parts: WrittenBar[][] = [];
    for (const bar of bars) {
        if (bar.start) parts.push([]);
        parts[parts.length - 1]!.push(bar);
    }
    let out = '', before = '';
    parts.forEach((part, p) => {
        const section = piece.sections[p], passages = passagesOf(part, bar => `${bar.bar.timeSignature} ${text(bar)}`);
        let closed = false;
        passages.forEach((passage, g) => passage.times[0]!.forEach((bar, b) => {
            const begins = b === 0 && passage.times.length > 1, starts = g === 0 && b === 0, now = text(bar);
            const { meter } = bar;
            out += (begins ? '{' : starts ? '[' : closed ? '' : '|') + (starts && section ? `*${MARKS[section.label ?? ''] ?? 'A'}` : '')
                + (meter ? `T${meter.top === '12' ? '12' : meter.top + meter.bottom}` : '') + (begins && passage.times.length > 2 ? `<${passage.times.length}x>` : '')
                + (!begins && !starts && now === before && now.trim() ? `x${' '.repeat(bar.cells.length - 1)}` : now);
            before = now;
            closed = passage.times.length > 1 && b === passage.times[0]!.length - 1;
            if (closed) out += '}';
        }));
        if (!closed) out += ']';
    });
    return out.endsWith(']') ? `${out.slice(0, -1)}Z` : `${out}Z`;
}

export function irealText(piece: Piece, { title, artists, name }: { title: string; artists: string[]; name: (chord: string) => string }): string {
    const first = piece.changes[0], plain = (text: string) => text.replace(/=/g, '-');
    // (a style there must be: an empty field before the key would part songs, and the app plays a chart in one)
    const fields = [plain(title), plain(artists.join(', ')) || 'Unknown', '', 'Pop', keyText(first?.key ? name(first.key) : null), '', `1r34LbKcu7${scrambled(music(piece, name))}`, '', first?.bpm ? String(first.bpm) : '', ''];
    return `irealb://${encodeURIComponent(fields.join('='))}`;
}
