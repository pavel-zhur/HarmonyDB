// The band chart built from the piece: its sections as the chart's parts, in each bar the chords that sound in it — a chord
// held from the bar before named again. For an analysis that comes without a chart of its own.

import type { Schemas } from '../../api/client';
import type { Piece } from '../piece';
import { barEntries } from './ireal';

export function bandChartOf(piece: Piece): Schemas['SourceV2BandChart'] {
    const entries = barEntries(piece);
    const bars = piece.bars.map((bar, i) => ({
        start: bar.start, end: bar.end,
        chords: entries[i]!.map(one => (one.chord ? { kind: 'chord' as const, name: one.name } : { kind: one.name === 'N.C.' ? 'noChord' as const : 'stop' as const, name: null })),
    }));
    // (the bars before the first section are in the first; those after a section, up to the next, in it)
    const starts = piece.sections.map((section, i) => (i ? section.from : 0));
    const parts = piece.sections.length
        ? piece.sections.map((section, i) => ({ name: section.name, label: section.label ?? undefined, bars: bars.slice(starts[i], starts[i + 1]) }))
        : [{ name: '', bars }];
    return { timeSignature: piece.bars[0]?.timeSignature ?? null, parts };
}
