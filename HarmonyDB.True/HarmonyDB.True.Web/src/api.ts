// The server's answers: always the shelf's API, asked as a guest (docker/nginx.conf).

/** An answer that is not a success: its status. */
export class Refused extends Error {
    constructor(address: string, readonly status: number) {
        super(`${address}: ${status}`);
    }
}

type Reach = (address: string, init?: RequestInit) => Promise<Response>;

let reach: Reach = (address, init) => fetch(address, init);

/** Another way to the API than the browser's: the pages' server asks it inside (server/server.ts). */
export function reachBy(other: Reach): void {
    reach = other;
}

export async function read<T>(address: string): Promise<T> {
    const answer = await reach(address, { headers: { Accept: 'application/json' } });
    if (!answer.ok) throw new Refused(address, answer.status);
    return await answer.json() as T;
}

/** Sends something; the answer's body, when it has one. */
export async function send<T = void>(address: string, body?: unknown): Promise<T> {
    const answer = await reach(address, {
        method: 'POST',
        headers: { Accept: 'application/json', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!answer.ok) throw new Refused(address, answer.status);
    return (answer.status === 204 ? undefined : await answer.json()) as T;
}
