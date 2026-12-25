// An analysis and its piece, read once for everything on the page that shows it (the views, the player). With a `way`
// (views/arrangement/wayOf.ts) the piece is the one its arrangement makes read so.

import { useMemo } from 'react';
import { useAnalysis, type Timeline } from '../data/analysis';
import { pieceOf, type Piece } from './piece';
import { timelineIn } from './views/arrangement/readings';
import { asWritten, type Way } from './views/arrangement/wayOf';

const pieces = new WeakMap<Timeline, Piece>();

function pieceFor(timeline: Timeline): Piece {
    let piece = pieces.get(timeline);
    if (!piece) {
        piece = pieceOf(timeline);
        pieces.set(timeline, piece);
    }
    return piece;
}

export function useAnalysisPiece(chordsId: string | null, share?: string | null, way: Way = asWritten) {
    const analysis = useAnalysis(chordsId, share);
    const { timeline: given = null, arrangement = null } = analysis.data?.content ?? {};
    const timeline = useMemo(() => given && (arrangement ? timelineIn(given, arrangement, way) : given), [given, arrangement, way]);
    return { analysis, piece: timeline ? pieceFor(timeline) : null };
}
