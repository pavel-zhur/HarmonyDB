// What the pages are made of: each answer of the server's, by its key, kept while the site is open. A page comes made
// (server/): the answers it was made of come with it, so the browser starts from the same page and asks for nothing.

import { useEffect, useReducer } from 'react';

export class Answers {
    /** What is being read or has been, by key. */
    readonly reading = new Map<string, Promise<void>>();

    constructor(readonly values: Record<string, unknown> = {}) {}

    read(of: string, start: () => Promise<unknown>): Promise<void> {
        let reading = this.reading.get(of);
        if (!reading) {
            reading = start().then(value => { this.values[of] = value; }, (error: unknown) => {
                console.error(error);
                this.values[of] = 'failed';
            });
            this.reading.set(of, reading);
        }
        return reading;
    }
}

let answers = new Answers();

/** The pages drawn from now on are made of these. */
export function drawFrom(others: Answers): void {
    answers = others;
}

/** How wide the server took the reader's page to be, in letters of a song's page; undefined: no server drew it. */
export const drawnColumns = () => answers.values['columns'] as number | undefined;

/** What is being read: `undefined` while it is, `'failed'` when it could not be. */
export function useRead<T>(start: () => Promise<T>, of: string): T | 'failed' | undefined {
    const [, again] = useReducer((times: number) => times + 1, 0);
    const known = of in answers.values;

    // on the server nothing happens after a page is drawn: it is drawn again when all it asked for is read
    if (import.meta.env.SSR && !known) void answers.read(of, start);

    useEffect(() => {
        if (known) return;
        let gone = false;
        void answers.read(of, start).then(() => { if (!gone) again(); });
        return () => { gone = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [of, known]);

    return answers.values[of] as T | 'failed' | undefined;
}
