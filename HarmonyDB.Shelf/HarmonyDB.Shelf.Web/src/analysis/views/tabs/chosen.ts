// The part and the capo chosen for a song's tabs, while the page stands.

import type { Score } from '../../../data/analysis';

export const chosen = new WeakMap<Score, { part?: number; capo?: number | null }>();

/** The capo a part's tab is for: the page's, or the one chosen for it here; null: the one that suits it best. */
export const capoFor = (score: Score, part: { index: number; kind: string }, first: number, pages: number): number | null => {
    const own = chosen.get(score);
    return part.kind !== 'guitar' ? null : pages || ((own?.part ?? first) === part.index ? own?.capo ?? null : null);
};
