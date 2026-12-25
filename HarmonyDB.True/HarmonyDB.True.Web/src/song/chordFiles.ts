// The analysis as files for other programs, and for those who work with its chords further: every chord with its place, its
// degree and its notes, as they lie in their octaves (JSON); and these notes as a score of one part (MusicXML; midi.ts makes a
// MIDI file of it).

import type { Score, Timeline } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/data/analysis';
import { movedKey, moveOf, nameAt, octaveOf, placeOf } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/moved';
import type { Piece } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/piece';
import { musicOf, type ChordEvent, type MusicBar } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/lead/music';
import type { Note } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/lead/rhythm';
import { parseKey } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/lead/spelling';
import type { NoteAlteration } from '../shelf.ts';

export interface About { title: string; artists: string[]; madeBy: string | null; link: string }

const OURS = 'True Chords by HarmonyDB';
const altered = (signs: string) => (signs.startsWith('b') ? -signs.length : signs.length);
const signsOf = (alter: number) => (alter < 0 ? 'b' : '#').repeat(Math.abs(alter));

/** A chord's or a note's letters moved along the line of fifths: its root, and its bass. */
const movedChord = (chord: string, move: number) => chord.replace(/^([A-G])(#+|b*)|(?<=\/)([A-G])(#+|b*)$/g, (_, root?: string, signs?: string, bass?: string, bassSigns?: string) => {
    const name = nameAt(placeOf({ step: root ?? bass!, alter: altered(signs ?? bassSigns ?? '') }) + move);
    return name.step + signsOf(name.alter);
});

function movedNote(note: string, midi: number, move: number): string {
    const [, step = 'C', signs = ''] = /^([A-G])(#+|b*)/.exec(note) ?? [], name = nameAt(placeOf({ step, alter: altered(signs) }) + move);
    return name.step + signsOf(name.alter) + octaveOf(midi, name);
}

const FIELDS = {
    bars: 'from 1; start, end and beats are seconds of the recording; tempo is in the beats of the meter',
    chords: 'bar and beat are counted from 1, at is the part of the beat it comes after; it lasts until its end, in seconds. kind: chord, noChord (N.C.), stop (the band is silent)',
    notes: 'the chord\'s notes in this song, in their octaves, the lowest first (C4 is middle C, MIDI 60). They are how the chord lies, not a fingering for an instrument',
    transposed: 'semitones from the recording\'s key: the names, the notes and the MIDI numbers are moved by it, the times are the recording\'s',
};

export function chordsJson(timeline: Timeline, about: About, semitones: number, alteration: NoteAlteration | null): string {
    const keyAt = (key: string | null | undefined) => (key && semitones ? movedKey(key, semitones, alteration) : key ?? null);
    const moves = timeline.bars.map(bar => (semitones ? moveOf(parseKey(bar.key ?? null)?.signature ?? 0, semitones, alteration) : 0));
    const barAt = (time: number) => Math.max(0, timeline.bars.filter(bar => bar.start <= time + 0.001).length - 1);
    return JSON.stringify({
        title: about.title, artists: about.artists, workedOutBy: about.madeBy, from: OURS, link: about.link,
        transposed: semitones,
        fields: FIELDS,
        sections: timeline.sections.filter(section => section.name).map(({ name, start, end }) => ({ name, start, end })),
        bars: timeline.bars.map((bar, i) => ({
            number: i + 1, start: bar.start, end: bar.end, beats: bar.beats, meter: bar.timeSignature, tempo: bar.tempo?.bpm ?? null, key: keyAt(bar.key),
        })),
        chords: timeline.chords.map(chord => {
            const bar = chord.place?.bar ?? barAt(chord.start), move = moves[bar] ?? 0, midi = chord.pitches.map(pitch => pitch + semitones);
            return {
                bar: bar + 1, beat: chord.place?.beat ?? null, at: chord.place?.at ? `${chord.place.at.numerator}/${chord.place.at.denominator}` : null,
                start: chord.start, end: chord.end, kind: chord.symbol.kind,
                name: chord.symbol.name ? movedChord(chord.symbol.name, move) : null, degree: chord.degree ?? null,
                notes: chord.writtenNotes?.map((note, i) => movedNote(note, midi[i]!, move)) ?? null, midi,
            };
        }),
    }, null, 1);
}

// ---- MusicXML -----------------------------------------------------------------------------------------------------------

/** Ticks of a quarter: a sixty-fourth and the tuplets of it are whole numbers of them. */
const QUARTER = 1680;
const SIXTY_FOURTHS = 16;      // in a quarter
const LETTERS = 'CDEFGAB';
const TYPES: Record<number, string> = { 1: 'whole', 2: 'half', 4: 'quarter', 8: 'eighth', 16: '16th', 32: '32nd', 64: '64th' };
/** What MusicXML calls a chord's kind; another is written by its text. */
const KINDS: Record<string, string> = {
    '': 'major', m: 'minor', 7: 'dominant', maj7: 'major-seventh', M7: 'major-seventh', m7: 'minor-seventh', mmaj7: 'major-minor', dim: 'diminished', dim7: 'diminished-seventh',
    m7b5: 'half-diminished', aug: 'augmented', '+': 'augmented', 6: 'major-sixth', m6: 'minor-sixth', 9: 'dominant-ninth', maj9: 'major-ninth', m9: 'minor-ninth',
    11: 'dominant-11th', m11: 'minor-11th', 13: 'dominant-13th', sus2: 'suspended-second', sus4: 'suspended-fourth', 5: 'power',
};

const escaped = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const alterXml = (alter: number, prefix = '') => (alter ? `<${prefix}alter>${alter}</${prefix}alter>` : '');

function harmony({ text, rest }: ChordEvent): string {
    if (rest) return '<harmony><root><root-step text="">C</root-step></root><kind text="N.C.">none</kind></harmony>';
    const [, step = 'C', signs = '', kind = '', bass, bassSigns = ''] = /^([A-G])(#+|b*)(.*?)(?:\/([A-G])(#+|b*))?$/.exec(text) ?? [];
    return `<harmony><root><root-step>${step}</root-step>${alterXml(altered(signs), 'root-')}</root><kind text="${escaped(kind)}">${KINDS[kind] ?? 'other'}</kind>`
        + `${bass ? `<bass><bass-step>${bass}</bass-step>${alterXml(altered(bassSigns), 'bass-')}</bass>` : ''}</harmony>`;
}

/** A moment of a free bar at which nothing sounds. */
const SILENCE: Note = { pos: 0, beats: 1, unit: 4, dots: 0, tuplet: 0, rest: true, bar: false, tieIn: false, tieOut: false, beam: null, free: true, sound: null };

/** The bar's beats in ticks; a free bar's moments a quarter each. */
const beatsOf = (bar: MusicBar) => bar.beats.map((_, i) => (bar.free ? QUARTER : bar.lengths[i]! * QUARTER / SIXTY_FOURTHS));

function notes(note: Note, duration: number, fermata: boolean): string {
    const type = `<type>${TYPES[note.unit]}</type>${'<dot/>'.repeat(note.dots)}`;
    const whole = 4 * QUARTER / note.unit * (2 - 0.5 ** note.dots);
    const tuplet = note.tuplet ? `<time-modification><actual-notes>${note.tuplet}</actual-notes><normal-notes>${Math.round(note.tuplet * duration / whole)}</normal-notes></time-modification>` : '';
    const held = fermata ? '<fermata/>' : '';
    if (note.rest) return `<note><rest${note.bar ? ' measure="yes"' : ''}/><duration>${duration}</duration><voice>1</voice>${note.bar ? '' : type + tuplet}${held && `<notations>${held}</notations>`}</note>`;
    const ties = (written: 'tie' | 'tied') => `${note.tieIn ? `<${written} type="stop"/>` : ''}${note.tieOut ? `<${written} type="start"/>` : ''}`;
    // a chord whose notes the analysis does not write is a slash
    const heads = note.sound?.heads.map(head => {
        const height = 31 - head.line;          // (letters from C0; the top line, 0, is F5 written an octave from its sound: lead/voicing.ts)
        return `<pitch><step>${LETTERS[height % 7]}</step>${alterXml(head.alter)}<octave>${Math.floor(height / 7)}</octave></pitch>`;
    }) ?? ['<pitch><step>B</step><octave>3</octave></pitch>'];
    return heads.map((head, i) => {
        const notations = ties('tied') + (i === 0 ? held : '');
        return `<note>${i ? '<chord/>' : ''}${head}<duration>${duration}</duration>${ties('tie')}<voice>1</voice>${type}${tuplet}${note.sound ? '' : '<notehead>slash</notehead>'}${notations && `<notations>${notations}</notations>`}</note>`;
    }).join('');
}

/** The chords' notes as a score of one part, with its times on the recording, in the recording's key. */
export function chordsScore(piece: Piece, about: About): Score & { times: NonNullable<Score['times']> } {
    const { bars } = musicOf(piece, null, { chord: name => name, data: name => name, degree: degree => degree, key: key => key, transposed: false });
    let signature: number | null = null;
    const measures = bars.map((bar, b) => {
        const beats = beatsOf(bar);
        const ticks = (pos: number) => {
            const whole = Math.min(beats.length, Math.floor(pos + 1e-6));
            return Math.round(beats.slice(0, whole).reduce((sum, one) => sum + one, 0) + (pos - whole) * (beats[whole] ?? 0));
        };
        const key = bar.key?.signature ?? signature ?? 0, meter = bar.signature ?? (bar.free ? { top: String(beats.length), bottom: '4' } : null);
        const attributes = [
            b === 0 && `<divisions>${QUARTER}</divisions>`,
            key !== signature && `<key><fifths>${key}</fifths>${bar.key ? `<mode>${bar.key.minor ? 'minor' : 'major'}</mode>` : ''}</key>`,
            meter && `<time${bar.free ? ' print-object="no"' : ''}><beats>${meter.top}</beats><beat-type>${meter.bottom}</beat-type></time>`,
            // as a guitar is written, an octave above its sound
            b === 0 && '<clef><sign>G</sign><line>2</line><clef-octave-change>-1</clef-octave-change></clef>',
        ].filter(Boolean).join('');
        signature = key;
        const above = (inside: string, sound = '') => `<direction placement="above"><direction-type>${inside}</direction-type>${sound}</direction>`;
        const tempo = bar.tempo && above(`<metronome><beat-unit>${TYPES[bar.tempo.unit]}</beat-unit>${bar.tempo.dotted ? '<beat-unit-dot/>' : ''}<per-minute>${bar.tempo.bpm}</per-minute></metronome>`,
            `<sound tempo="${bar.tempo.bpm * 4 / bar.tempo.unit * (bar.tempo.dotted ? 1.5 : 1)}"/>`);
        const events = [...bar.events];
        // (a free bar marks only the moments something sounds)
        const all = bar.free ? bar.beats.map((_, pos) => bar.notes.find(note => note.pos === pos) ?? { ...SILENCE, pos }) : bar.notes;
        const written = all.map((note, i) => {
            const next = all[i + 1]?.pos ?? Infinity, here = events.filter(one => one.pos < next - 1e-6);
            events.splice(0, here.length);
            const held = bar.fermata.some(beat => beat >= note.pos - 1e-6 && beat < note.pos + note.beats - 1e-6);
            return here.map(harmony).join('') + notes(note, ticks(note.pos + note.beats) - ticks(note.pos), held);
        });
        return `<measure number="${bar.number}"${bar.pickup ? ' implicit="yes"' : ''}>${attributes && `<attributes>${attributes}</attributes>`}`
            + `${bar.section ? above(`<rehearsal>${escaped(bar.section)}</rehearsal>`) : ''}${tempo ?? ''}${written.join('')}</measure>`;
    });
    const musicXml = `<?xml version="1.0" encoding="UTF-8"?>\n<score-partwise version="4.0"><work><work-title>${escaped(about.title)}</work-title></work>`
        + `<identification><creator type="artist">${escaped(about.artists.join(', '))}</creator><encoding><software>${OURS}</software></encoding><source>${escaped(about.link)}</source></identification>`
        + '<part-list><score-part id="P1"><part-name>Chords</part-name><score-instrument id="P1-I1"><instrument-name>Guitar</instrument-name></score-instrument>'
        + `<midi-instrument id="P1-I1"><midi-channel>1</midi-channel><midi-program>26</midi-program></midi-instrument></score-part></part-list><part id="P1">${measures.join('\n')}</part></score-partwise>`;
    return { musicXml, times: { end: bars.at(-1)!.end, bars: bars.map((bar, i) => ({ beats: bar.beats, timeSignature: bar.free ? `${bar.beats.length}/4` : piece.bars[i]!.timeSignature })) } };
}
