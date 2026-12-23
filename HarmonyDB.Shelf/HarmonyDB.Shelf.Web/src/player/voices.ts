// The notes of an analysis, and of its score, as sounds: each on an instrument of its General MIDI family — struck,
// plucked or held —, the drums as drums. Made here, from plain waves and noise: no recordings of instruments.
//
//   playVoice(context, destination, when, voice, seconds)   one note at context time `when`; its sources, to stop them

import { DRUM_KINDS, drumKind, type DrumKindId } from '../analysis/views/roll/drums';
import { string } from '../chords/sound';

export interface Voice {
    /** when on the recording, seconds */
    time: number;
    end: number;
    /** MIDI: the note, or the percussion key of a drum */
    pitch: number;
    /** 0…127; null: not said */
    velocity: number | null;
    /** General MIDI program, 0…127; null: not said */
    program: number | null;
    drum: boolean;
    /** of a score: which of its parts, from 0 */
    part?: number;
}

interface Tone {
    /** how loud each harmonic is, the fundamental first */
    harmonics: readonly number[];
    attack: number;
    /** the time it dies away in while it is held; null: it does not */
    decay: number | null;
    release: number;
}

const struck: Tone = { harmonics: [1, 0.45, 0.28, 0.14, 0.09, 0.05, 0.03], attack: 0.004, decay: 1.1, release: 0.12 };
const bell: Tone = { harmonics: [1, 0, 0.35, 0, 0, 0.18], attack: 0.002, decay: 0.7, release: 0.3 };
const organ: Tone = { harmonics: [1, 0.7, 0.4, 0.35, 0, 0.2, 0, 0.15], attack: 0.012, decay: null, release: 0.05 };
const bowed: Tone = { harmonics: [1, 0.55, 0.42, 0.28, 0.2, 0.14, 0.1, 0.07], attack: 0.07, decay: null, release: 0.14 };
const sung: Tone = { harmonics: [1, 0.5, 0.18, 0.08, 0.04], attack: 0.045, decay: null, release: 0.1 };
const brass: Tone = { harmonics: [1, 0.8, 0.65, 0.45, 0.3, 0.2, 0.12], attack: 0.03, decay: null, release: 0.08 };
const reed: Tone = { harmonics: [1, 0.18, 0.55, 0.12, 0.3, 0.08, 0.14], attack: 0.025, decay: null, release: 0.07 };
const flute: Tone = { harmonics: [1, 0.22, 0.07, 0.02], attack: 0.04, decay: null, release: 0.09 };
const pad: Tone = { harmonics: [1, 0.4, 0.25, 0.12, 0.06], attack: 0.16, decay: null, release: 0.3 };

/** The sixteen families of General MIDI, by program / 8. */
const FAMILIES: readonly (Tone | 'plucked')[] = [
    struck, bell, organ, 'plucked', 'plucked', bowed, bowed, brass, reed, flute, brass, pad, pad, 'plucked', bell, pad,
];
/** Choirs and voices stand among the ensembles. */
const VOICES = new Set([52, 53, 54, 85, 91]);

/** How loud one note is among others. */
const LEVEL = 0.22;
/** How long a plucked string rings, at most. */
const RING = 2.5;

const toneOf = (program: number | null) => (program === null ? struck : VOICES.has(program) ? sung : FAMILIES[program >> 3] ?? struck);
const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** What is made once for a context and kept: by what, by its name. */
const made = new WeakMap<BaseAudioContext, Map<unknown, unknown>>();
function once<T>(context: BaseAudioContext, what: unknown, make: () => T): T {
    let kept = made.get(context);
    if (!kept) made.set(context, kept = new Map());
    if (!kept.has(what)) kept.set(what, make());
    return kept.get(what) as T;
}

export function playVoice(context: BaseAudioContext, destination: AudioNode, when: number, voice: Voice, seconds: number): AudioScheduledSourceNode[] {
    const level = LEVEL * (voice.velocity === null ? 1 : 0.35 + 0.65 * voice.velocity / 100);
    if (voice.drum) return playDrum(context, destination, when, DRUM_KINDS[drumKind(voice.pitch)]!.id, level);
    const tone = toneOf(voice.program);
    return tone === 'plucked' ? pluck(context, destination, when, voice.pitch, seconds, level) : hold(context, destination, when, voice.pitch, seconds, level, tone);
}

function hold(context: BaseAudioContext, destination: AudioNode, when: number, pitch: number, seconds: number, level: number, tone: Tone): AudioScheduledSourceNode[] {
    const source = context.createOscillator(), envelope = context.createGain();
    source.setPeriodicWave(once(context, tone, () => {
        const sines = new Float32Array(tone.harmonics.length + 1);
        sines.set(tone.harmonics, 1);
        return context.createPeriodicWave(new Float32Array(sines.length), sines);
    }));
    source.frequency.value = frequency(pitch);
    const up = when + tone.attack, end = when + Math.max(seconds, tone.attack + 0.03);
    envelope.gain.setValueAtTime(0, when);
    envelope.gain.linearRampToValueAtTime(level, up);
    // (low strings ring longer than high ones)
    if (tone.decay) envelope.gain.setTargetAtTime(0, up, tone.decay * 2 ** ((60 - pitch) / 24));
    envelope.gain.setTargetAtTime(0, end, tone.release / 4);
    source.connect(envelope);
    envelope.connect(destination);
    source.addEventListener('ended', () => envelope.disconnect(), { once: true });
    source.start(when);
    source.stop(end + tone.release * 1.5);
    return [source];
}

function pluck(context: BaseAudioContext, destination: AudioNode, when: number, pitch: number, seconds: number, level: number): AudioScheduledSourceNode[] {
    const source = context.createBufferSource(), envelope = context.createGain(), body = context.createBiquadFilter();
    source.buffer = once(context, `string ${pitch}`, () => string(context, frequency(pitch), RING));
    body.type = 'lowpass';
    body.frequency.value = Math.min(6000, frequency(pitch) * 8);
    const end = when + Math.min(Math.max(seconds, 0.08), RING - 0.1);
    envelope.gain.setValueAtTime(level * 2, when);
    envelope.gain.setTargetAtTime(0, end, 0.03);
    source.connect(body);
    body.connect(envelope);
    envelope.connect(destination);
    source.addEventListener('ended', () => envelope.disconnect(), { once: true });
    source.start(when);
    source.stop(end + 0.15);
    return [source];
}

// ---- the drums: a falling tone (the skin) and noise (the wires, the metal) ------------------------------------------

interface Drum {
    /** the tone: from and to, Hz, how fast it falls and how long it sounds, how loud; none */
    tone?: { from: number; to: number; fall: number; length: number; level: number };
    /** the noise: how long it sounds, how loud; `high`: only its hiss */
    noise?: { length: number; level: number; high?: boolean };
}

const drums: Record<DrumKindId, Drum> = {
    kick: { tone: { from: 150, to: 48, fall: 0.03, length: 0.13, level: 1.6 }, noise: { length: 0.004, level: 0.4 } },
    snare: { tone: { from: 240, to: 180, fall: 0.02, length: 0.06, level: 0.7 }, noise: { length: 0.08, level: 0.7 } },
    sideStick: { tone: { from: 1750, to: 1650, fall: 0.01, length: 0.014, level: 0.8 } },
    clap: { noise: { length: 0.06, level: 0.8 } },
    closedHat: { noise: { length: 0.022, level: 0.45, high: true } },
    pedalHat: { noise: { length: 0.03, level: 0.3, high: true } },
    openHat: { noise: { length: 0.16, level: 0.4, high: true } },
    crash: { noise: { length: 0.5, level: 0.5, high: true } },
    ride: { tone: { from: 3100, to: 3100, fall: 1, length: 0.12, level: 0.08 }, noise: { length: 0.22, level: 0.22, high: true } },
    tambourine: { noise: { length: 0.07, level: 0.4, high: true } },
    shaker: { noise: { length: 0.04, level: 0.3, high: true } },
    cowbell: { tone: { from: 800, to: 800, fall: 1, length: 0.08, level: 0.5 } },
    highTom: { tone: { from: 260, to: 190, fall: 0.05, length: 0.16, level: 1 } },
    midTom: { tone: { from: 200, to: 140, fall: 0.05, length: 0.18, level: 1.1 } },
    lowTom: { tone: { from: 150, to: 95, fall: 0.06, length: 0.22, level: 1.3 } },
    percussion: { tone: { from: 520, to: 430, fall: 0.02, length: 0.06, level: 0.5 }, noise: { length: 0.02, level: 0.2 } },
};

function drumBuffer(context: BaseAudioContext, { tone, noise }: Drum): AudioBuffer {
    const rate = context.sampleRate, length = 5 * Math.max(tone?.length ?? 0, noise?.length ?? 0);
    const buffer = context.createBuffer(1, Math.ceil(length * rate), rate), data = buffer.getChannelData(0);
    let phase = 0, before = 0, before2 = 0;
    for (let i = 0; i < data.length; i++) {
        const t = i / rate;
        let value = 0;
        if (tone) {
            phase += 2 * Math.PI * (tone.to + (tone.from - tone.to) * Math.exp(-t / tone.fall)) / rate;
            value += tone.level * Math.exp(-t / tone.length) * Math.sin(phase);
        }
        if (noise) {
            const white = Math.random() * 2 - 1;
            // the hiss: twice the difference of neighbours
            value += noise.level * Math.exp(-t / noise.length) * (noise.high ? (white - 2 * before + before2) / 2 : white);
            before2 = before;
            before = white;
        }
        data[i] = value * Math.min(1, i / 20);
    }
    return buffer;
}

function playDrum(context: BaseAudioContext, destination: AudioNode, when: number, kind: DrumKindId, level: number): AudioScheduledSourceNode[] {
    const source = context.createBufferSource(), gain = context.createGain();
    source.buffer = once(context, kind, () => drumBuffer(context, drums[kind]));
    gain.gain.value = level * 1.6;
    source.connect(gain);
    gain.connect(destination);
    source.addEventListener('ended', () => gain.disconnect(), { once: true });
    source.start(when);
    return [source];
}
