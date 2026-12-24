/** A song's views, in the order they are offered. */
export const views = ['text', 'arrangement', 'time', 'grid', 'lead', 'ireal', 'band', 'score', 'commentary'] as const;
export type View = typeof views[number];
