/** A song's views, in the order they are offered. */
export const views = ['text', 'time', 'grid', 'lead', 'ireal', 'band', 'score'] as const;
export type View = typeof views[number];
