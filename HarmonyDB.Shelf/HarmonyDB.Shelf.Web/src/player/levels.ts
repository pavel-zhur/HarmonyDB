// How loud things are: at 100% every recording, and every sound of the player's own beside it, is normally loud.
//
//   levelOf(buffer, peak)   what a recording is multiplied by to be at NORMAL
//   STREAM_LEVEL            the same for a recording that only streams: it cannot be measured yet
//   ROW_LEVEL               the same for the player's own sounds, a little under the recording (measured over eight songs)

/** The loudness recordings are brought to, LUFS: what the music services play at. */
const NORMAL = -14;
/** Not more than this louder: a quiet piece stays a quiet piece. */
const MOST = 2;
/** The loudness is measured on this many stretches spread over the recording, of this many seconds each. */
const STRETCHES = 120, STRETCH = 0.4;

export const STREAM_LEVEL = 0.6;
export const ROW_LEVEL = { metronome: 1.5, chords: 1.65, notes: 0.43, score: 0.5 };

interface Filter { b0: number; b1: number; b2: number; a1: number; a2: number }

/** The weighting of ITU-R BS.1770, how loud a person hears each pitch: a high shelf, then a high pass. */
function weighting(rate: number): [Filter, Filter] {
    const shelf = (() => {
        const k = Math.tan(Math.PI * 1681.974450955533 / rate), q = 0.7071752369554196;
        const vh = 10 ** (3.999843853973347 / 20), vb = vh ** 0.4996667741545416, a0 = 1 + k / q + k * k;
        return { b0: (vh + vb * k / q + k * k) / a0, b1: 2 * (k * k - vh) / a0, b2: (vh - vb * k / q + k * k) / a0, a1: 2 * (k * k - 1) / a0, a2: (1 - k / q + k * k) / a0 };
    })();
    const pass = (() => {
        const k = Math.tan(Math.PI * 38.13547087602444 / rate), q = 0.5003270373238773, a0 = 1 + k / q + k * k;
        return { b0: 1, b1: -2, b2: 1, a1: 2 * (k * k - 1) / a0, a2: (1 - k / q + k * k) / a0 };
    })();
    return [shelf, pass];
}

/** The mean square of a stretch as it is heard. */
function power(data: Float32Array, from: number, to: number, [f, g]: [Filter, Filter]): number {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0, sum = 0;
    for (let i = from; i < to; i++) {
        const x = data[i]!;
        const y = f.b0 * x + f.b1 * x1 + f.b2 * x2 - f.a1 * y1 - f.a2 * y2;
        const z = g.b0 * y + g.b1 * y1 + g.b2 * y2 - g.a1 * z1 - g.a2 * z2;
        x2 = x1; x1 = x; y2 = y1; y1 = y; z2 = z1; z1 = z;
        sum += z * z;
    }
    return sum / (to - from);
}

const loudness = (mean: number) => -0.691 + 10 * Math.log10(mean);
const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** A recording's loudness, LUFS: its quiet stretches do not count. Null: there is nothing to hear. */
export function measure(buffer: AudioBuffer): number | null {
    const filters = weighting(buffer.sampleRate), length = Math.round(STRETCH * buffer.sampleRate);
    const count = Math.min(STRETCHES, Math.floor(buffer.length / length)), powers: number[] = [];
    for (let i = 0; i < count; i++) {
        const from = Math.floor(i / count * buffer.length);
        let sum = 0;
        for (let c = 0; c < buffer.numberOfChannels; c++) sum += power(buffer.getChannelData(c), from, Math.min(buffer.length, from + length), filters);
        powers.push(buffer.numberOfChannels === 1 ? sum * 2 : sum);
    }
    const heard = powers.filter(p => p > 0 && loudness(p) > -70);
    if (!heard.length) return null;
    const gate = loudness(average(heard)) - 10;
    return loudness(average(heard.filter(p => loudness(p) > gate)));
}

export function levelOf(buffer: AudioBuffer, peak: number): number {
    const heard = measure(buffer);
    if (heard === null) return 1;
    const level = Math.min(MOST, 10 ** ((NORMAL - heard) / 20));
    // louder only as far as its loudest moment allows
    return level > 1 ? Math.max(1, Math.min(level, 1 / peak)) : level;
}
