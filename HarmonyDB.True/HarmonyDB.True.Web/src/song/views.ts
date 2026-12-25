/** A song's views, in the order they are offered. */
export const views = ['arrangement', 'lead', 'time', 'grid', 'ireal', 'band', 'score', 'tabs', 'commentary'] as const;
export type View = typeof views[number];

/** The views this song has. */
export const offeredIn = ({ told, score }: { told: boolean; score: boolean }) => views.filter(one => (one === 'commentary' ? told : one === 'tabs' ? score : true));

/**
 * What the page's address asks to see: "?view=tabs&part=3" — the view (null: none named), and of the tabs the score's part they
 * are of, by its place in the score (in the address counted from 1; null: none named).
 */
export function seenIn(address: URLSearchParams, offered: readonly View[]): { view: View | null; part: number | null } {
    const view = offered.find(one => one === address.get('view')) ?? null, part = Number(address.get('part'));
    return { view, part: view === 'tabs' && Number.isInteger(part) && part > 0 ? part - 1 : null };
}
export function withSeen(address: URLSearchParams, view: View | null, part: number | null = null): URLSearchParams {
    const next = new URLSearchParams(address);
    if (view) next.set('view', view); else next.delete('view');
    if (part !== null) next.set('part', String(part + 1)); else next.delete('part');
    return next;
}
