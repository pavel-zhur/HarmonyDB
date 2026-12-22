// The server's answers: always the shelf's API, asked as a guest (docker/nginx.conf).

import { useEffect, useState } from 'react';

/** An answer that is not a success: its status. */
export class Refused extends Error {
    constructor(address: string, readonly status: number) {
        super(`${address}: ${status}`);
    }
}

export async function read<T>(address: string): Promise<T> {
    const answer = await fetch(address, { headers: { Accept: 'application/json' } });
    if (!answer.ok) throw new Refused(address, answer.status);
    return await answer.json() as T;
}

/** Sends something; the answer's body, when it has one. */
export async function send<T = void>(address: string, body?: unknown): Promise<T> {
    const answer = await fetch(address, {
        method: 'POST',
        headers: { Accept: 'application/json', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!answer.ok) throw new Refused(address, answer.status);
    return (answer.status === 204 ? undefined : await answer.json()) as T;
}

/** What is being read: `undefined` while it is, `'failed'` when it could not be. */
export function useRead<T>(start: () => Promise<T>, of: string): T | 'failed' | undefined {
    const [read, setRead] = useState<{ of: string; value: T | 'failed' }>();

    useEffect(() => {
        let gone = false;
        start().then(
            value => { if (!gone) setRead({ of, value }); },
            (error: unknown) => {
                console.error(error);
                if (!gone) setRead({ of, value: 'failed' });
            },
        );
        return () => { gone = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [of]);

    return read?.of === of ? read.value : undefined;
}
