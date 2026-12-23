// The line that goes through the bar that sounds, in every view that lights its bars: where in the bar the music is, by
// its beats' times. Within a beat time goes evenly. A view draws it as an .an-ghead in the bar's element, seen while the bar
// is lit (analysis.css).
//
//   beatIn(beats, end, position)              how many of the bar's beats have gone (2.5: the third beat's middle)
//   shareIn(beats, end, position, meter)      how much of its written length has (0 … 1): in a meter of uneven beats
//                                             ("2+2+3/8") a beat is as long as its group

import { groupsOf } from './views/ireal';

export function beatIn(beats: readonly number[], end: number, position: number): number {
    let k = 0;
    while (k + 1 < beats.length && beats[k + 1]! <= position) k++;
    const start = beats[k]!, next = beats[k + 1] ?? end;
    return k + Math.min(1, Math.max(0, (position - start) / Math.max(0.001, next - start)));
}

export function shareIn(beats: readonly number[], end: number, position: number, timeSignature: string): number {
    const beat = beatIn(beats, end, position), groups = groupsOf(timeSignature);
    if (groups?.length !== beats.length) return beat / beats.length;
    const k = Math.min(groups.length - 1, Math.floor(beat)), sum = (some: number[]) => some.reduce((all, one) => all + one, 0);
    return (sum(groups.slice(0, k)) + (beat - k) * groups[k]!) / sum(groups);
}
