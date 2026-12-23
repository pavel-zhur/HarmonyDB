// A score as a MIDI file: each part a track of its own. The beats stand where the recording has them: a tempo is written
// for every beat, so the file goes with the recording and with a sequencer's bars alike.

import type { Score } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/data/analysis';
import { beatLengths, voicesOfScore } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/voices';

const QUARTER = 480;        // ticks
const DRUMS = 9;            // General MIDI's channel for them, from 0

interface Event { tick: number; bytes: number[] }

/** A number in sevens of bits, the highest first. */
function long(value: number): number[] {
    const bytes = [value & 127];
    for (let left = value >> 7; left; left >>= 7) bytes.unshift((left & 127) | 128);
    return bytes;
}
const big = (value: number, size: number) => Array.from({ length: size }, (_, i) => (value >> (8 * (size - 1 - i))) & 255);
const about = (kind: number, bytes: number[]) => [255, kind, ...long(bytes.length), ...bytes];

function track(events: Event[]): number[] {
    const bytes: number[] = [];
    let now = 0;
    // (of one moment, what ends goes before what begins: put in that order, and the order is kept)
    for (const { tick, bytes: event } of [...events].sort((one, other) => one.tick - other.tick)) {
        for (const byte of [...long(tick - now), ...event]) bytes.push(byte);
        now = tick;
    }
    const whole = [...bytes, 0, ...about(47, [])];
    return [0x4d, 0x54, 0x72, 0x6b, ...big(whole.length, 4), ...whole];
}

export function midi(score: Score & { times: NonNullable<Score['times']> }, names: readonly string[], semitones: number): Uint8Array<ArrayBuffer> {
    const { bars, end } = score.times;
    // the beats: when each is on the recording and where in the file; before the first bar a bar of four stands for what is before it
    const beats: { time: number; tick: number }[] = [], first = bars[0]!.beats[0]!;
    const conductor: Event[] = [];
    let tick = 0, meter = '';
    if (first > 0) {
        beats.push({ time: 0, tick });
        tick += 4 * QUARTER;
    }
    for (const bar of bars) {
        if (bar.timeSignature !== meter) {
            meter = bar.timeSignature;
            const [top = '4', bottom = '4'] = meter.split('/');
            conductor.push({ tick, bytes: about(88, [top.split('+').reduce((sum, one) => sum + Number(one), 0), Math.log2(Number(bottom)), 24, 8]) });
        }
        const lengths = beatLengths(bar.timeSignature, bar.beats.length);
        bar.beats.forEach((time, i) => {
            beats.push({ time, tick });
            tick += Math.round((lengths[i] ?? 1) * QUARTER);
        });
    }
    beats.push({ time: end, tick });
    for (let i = 0; i + 1 < beats.length; i++) {
        const quarters = (beats[i + 1]!.tick - beats[i]!.tick) / QUARTER;
        conductor.push({ tick: beats[i]!.tick, bytes: about(81, big(Math.min(0xffffff, Math.max(1, Math.round((beats[i + 1]!.time - beats[i]!.time) / quarters * 1e6))), 3)) });
    }
    const at = (time: number) => {
        let i = 0;
        while (i + 2 < beats.length && beats[i + 1]!.time <= time) i++;
        const from = beats[i]!, to = beats[i + 1]!;
        return Math.round(from.tick + Math.min(1, (time - from.time) / (to.time - from.time)) * (to.tick - from.tick));
    };

    const voices = voicesOfScore(score)!;
    const tracks = names.map((name, part) => {
        const own = voices.filter(voice => voice.part === part), drums = own.some(voice => voice.drum), channel = drums ? DRUMS : [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15][part % 15]!;
        const program = own.find(voice => voice.program !== null)?.program ?? 0;
        const events: Event[] = [{ tick: 0, bytes: about(3, [...new TextEncoder().encode(name)]) }, { tick: 0, bytes: [0xc0 | channel, program] }];
        const notes = own.map(voice => ({ from: at(voice.time), to: at(voice.end), pitch: voice.drum ? voice.pitch : voice.pitch + semitones })).map(note => ({ ...note, to: Math.max(note.to, note.from + 1) }));
        for (const note of notes) events.push({ tick: note.to, bytes: [0x80 | channel, note.pitch, 0] });
        for (const note of notes) events.push({ tick: note.from, bytes: [0x90 | channel, note.pitch, 96] });
        return track(events);
    });
    return Uint8Array.from([0x4d, 0x54, 0x68, 0x64, ...big(6, 4), ...big(1, 2), ...big(tracks.length + 1, 2), ...big(QUARTER, 2), ...track(conductor), ...tracks.flat()]);
}
