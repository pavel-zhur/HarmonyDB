// An analysis and its piece, made once for everything on the page that shows it (the views, the player), read the way
// asked for (views/arrangement/wayOf.ts).

import { useAnalysis } from '../data/analysis';
import { pieceOf, type Piece } from './piece';
import { timelineOf } from './timeline';
import type { Arrangement } from './views/arrangement/read';
import { asWritten, type Way } from './views/arrangement/wayOf';

const pieces = new WeakMap<Arrangement, Map<string, Piece>>();

function pieceFor(arrangement: Arrangement, duration: number | null, way: Way): Piece {
    let made = pieces.get(arrangement);
    if (!made) pieces.set(arrangement, made = new Map());
    const key = JSON.stringify([way.variant, way.fingering]);
    let piece = made.get(key);
    if (!piece) made.set(key, piece = pieceOf(timelineOf(arrangement, duration, way)));
    return piece;
}

export function useAnalysisPiece(chordsId: string | null, share?: string | null, way: Way = asWritten) {
    const analysis = useAnalysis(chordsId, share);
    const { arrangement, recording } = analysis.data?.content ?? {};
    return { analysis, piece: arrangement ? pieceFor(arrangement, recording?.duration ?? null, way) : null };
}
