// The line that goes through the bar that sounds, in every view that lights its bars: where in the bar the music is, by
// its beats' times. Within a beat time goes evenly. A view draws it as an .an-ghead in the bar's element, seen while the bar
// is lit (analysis.css).
//
//   beatIn(beats, end, position)              how many of the bar's beats have gone (2.5: the third beat's middle)
//   shareIn(beats, end, position, meter)      how much of its written length has (0 … 1): in a meter of uneven beats
//                                             ("2+2+3/8") a beat is as long as its group
//   timeIn(beats, end, share, meter)          when so much of it has: shareIn the other way round

import { groupsOf } from './views/ireal';

export function beatIn(beats: readonly number[], end: number, position: number): number {
    let k = 0;
    while (k + 1 < beats.length && beats[k + 1]! <= position) k++;
    const start = beats[k]!, next = beats[k + 1] ?? end;
    return k + Math.min(1, Math.max(0, (position - start) / Math.max(0.001, next - start)));
}

const sum = (some: readonly number[]) => some.reduce((all, one) => all + one, 0);
/** How long each beat is written. */
function writtenBeats(beats: readonly number[], timeSignature: string): readonly number[] {
    const groups = groupsOf(timeSignature);
    return groups?.length === beats.length ? groups : beats.map(() => 1);
}

export function shareIn(beats: readonly number[], end: number, position: number, timeSignature: string): number {
    const beat = beatIn(beats, end, position), written = writtenBeats(beats, timeSignature);
    const k = Math.min(written.length - 1, Math.floor(beat));
    return (sum(written.slice(0, k)) + (beat - k) * written[k]!) / sum(written);
}

export function timeIn(beats: readonly number[], end: number, share: number, timeSignature: string): number {
    const written = writtenBeats(beats, timeSignature);
    let k = 0, left = share * sum(written);
    while (k + 1 < written.length && left >= written[k]! - 1e-6) left -= written[k++]!;
    const start = beats[k]!;
    return start + ((beats[k + 1] ?? end) - start) * Math.min(1, Math.max(0, left / written[k]!));
}
