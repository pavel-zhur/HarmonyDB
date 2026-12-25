/** A song's views, in the order they are offered. */
export const views = ['arrangement', 'lead', 'time', 'grid', 'ireal', 'band', 'score', 'tabs', 'commentary'] as const;
export type View = typeof views[number];
