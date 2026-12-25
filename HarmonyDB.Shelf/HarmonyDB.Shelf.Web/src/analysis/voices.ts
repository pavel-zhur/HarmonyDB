// What sounds when an analysis's notes, or its score, are played (player/voices.ts), in the order it begins.
//
//   voicesOfNotes(notes)   the notes heard in each part, and the drums, the last part
//   voicesOfScore(score)   the score's notes, each at its place between the beats of its bar, by the score's own times on
//                          the recording; null: the score has none, and only stands
//
// Of a score: tied notes are one note; grace notes, cues, and what is written without a pitch (slashes, spoken words) do
// not sound.

import type { Notes, Score } from '../data/analysis';
import type { Voice } from '../player/voices';

const inOrder = (voices: Voice[]) => voices.sort((one, other) => one.time - other.time);

/** A drum hit's length: it sounds as long as it does. */
const HIT = 0.1;

export function voicesOfNotes(notes: Notes): Voice[] {
    return inOrder([
        ...notes.parts.flatMap((part, i) => part.notes.map(note => ({
            time: note.start, end: note.end, pitch: note.pitch, velocity: note.velocity ?? null, program: part.program ?? null, drum: false, part: i,
        }))),
        ...notes.drums.map(hit => ({ time: hit.start, end: hit.start + HIT, pitch: hit.drum, velocity: hit.velocity ?? null, program: null, drum: true, part: notes.parts.length })),
    ]);
}

/** How many quarters each beat of a bar takes. */
export function beatLengths(timeSignature: string, count: number): number[] {
    const [top = '4', bottom = '4'] = timeSignature.split('/'), one = 4 / (Number(bottom) || 4);
    if (top.includes('+')) return top.split('+').map(group => Number(group) * one);
    return Array.from({ length: count }, () => ([6, 9, 12].includes(Number(top)) ? 3 : 1) * one);
}

/** Where a place in a bar (quarters from its start) is on the recording. */
export function placing(beats: readonly number[], end: number, lengths: readonly number[]): (quarters: number) => number {
    return quarters => {
        let left = quarters;
        for (let i = 0; i < beats.length; i++) {
            const length = lengths[i] ?? 1, next = beats[i + 1] ?? end;
            if (left < length || i === beats.length - 1) return beats[i]! + Math.min(1, left / length) * (next - beats[i]!);
            left -= length;
        }
        return end;
    };
}

const numberIn = (element: Element, name: string) => Number(element.querySelector(`:scope > ${name}`)?.textContent ?? 0);
const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function voicesOfScore(score: Score): Voice[] | null {
    const times = score.times;
    if (!times) return null;
    const doc = new DOMParser().parseFromString(score.musicXml, 'application/xml');
    const voices: Voice[] = [];
    const parts = [...doc.querySelectorAll('part-list > score-part')];
    for (const written of doc.querySelectorAll('score-partwise > part')) {
        const part = parts.findIndex(one => one.id === written.id), about = parts[part];
        const program = Number(about?.querySelector('midi-instrument > midi-program')?.textContent ?? 0);
        // the percussion key each of its instruments is
        const keys = new Map([...about?.querySelectorAll('midi-instrument') ?? []].map(one => [one.id, numberIn(one, 'midi-unpitched') - 1]));
        const tied = new Map<number, Voice>();
        let divisions = 1, transposed = 0;
        [...written.children].filter(one => one.tagName === 'measure').forEach((measure, i) => {
            const bar = times.bars[i];
            if (!bar?.beats.length) return;
            const at = placing(bar.beats, times.bars[i + 1]?.beats[0] ?? times.end, beatLengths(bar.timeSignature, bar.beats.length));
            let now = 0, began = 0;
            for (const element of measure.children) {
                const duration = numberIn(element, 'duration') / divisions;
                if (element.tagName === 'attributes') {
                    divisions = numberIn(element, 'divisions') || divisions;
                    const transpose = element.querySelector('transpose');
                    if (transpose) transposed = numberIn(transpose, 'chromatic') + 12 * numberIn(transpose, 'octave-change');
                } else if (element.tagName === 'backup') now -= duration;
                else if (element.tagName === 'forward') now += duration;
                else if (element.tagName === 'note' && !element.querySelector(':scope > grace, :scope > cue')) {
                    if (!element.querySelector(':scope > chord')) {
                        began = now;
                        now += duration;
                    }
                    const pitched = element.querySelector(':scope > pitch'), unpitched = element.querySelector(':scope > unpitched');
                    const head = element.querySelector(':scope > notehead')?.textContent;
                    const time = at(began), end = at(began + duration);
                    if (unpitched) {
                        const key = keys.get(element.querySelector(':scope > instrument')?.id ?? '') ?? [...keys.values()][0];
                        if (key !== undefined && key >= 0) voices.push({ time, end, pitch: key, velocity: null, program: null, drum: true, part });
                    } else if (pitched && head !== 'slash' && head !== 'x') {
                        const step = STEPS[pitched.querySelector('step')?.textContent?.trim() ?? 'C']!;
                        const pitch = 12 * (numberIn(pitched, 'octave') + 1) + step + numberIn(pitched, 'alter') + transposed;
                        const ties = [...element.querySelectorAll(':scope > tie')].map(tie => tie.getAttribute('type'));
                        let voice = ties.includes('stop') ? tied.get(pitch) : undefined;
                        if (voice) voice.end = end;
                        else voices.push(voice = { time, end, pitch, velocity: null, program: program ? program - 1 : null, drum: false, part });
                        if (ties.includes('start')) tied.set(pitch, voice);
                        else tied.delete(pitch);
                    }
                }
            }
        });
    }
    return inOrder(voices);
}
