// What the grid of bars writes in each beat.

import { partName, type Bar, type Part } from '../piece';

export interface Slot { time: number; part: Part; label: string | null; share: number; degree: string | null }

/** Every beat's parts with the name written where the chord changes (or a chord written again is struck again). */
export function slotsOf(bars: Bar[]): Slot[][][] {
    let prevName: string | null = null, prevRun: Part['run'] = null;
    return bars.map(bar => bar.parts.map(parts => parts.map((part, j) => {
        const name = partName(part);
        const fresh = name !== prevName || (!!part.run && part.run !== prevRun);
        prevName = name;
        prevRun = part.run;
        const next = parts[j + 1];
        const from = part.at[0] / part.at[1], to = next ? next.at[0] / next.at[1] : 1;
        return { time: part.time, part, label: fresh ? name : null, share: to - from, degree: part.chord?.degree ?? null };
    })));
}
