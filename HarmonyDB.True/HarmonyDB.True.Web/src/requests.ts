// The requests for songs: those shown, sending one, and saying how to be told when it is made.

import { useRead } from './answers.ts';
import { read, send } from './api.ts';
import type { Language } from './languages.ts';
import type { Got, Schemas } from './shelf.ts';

export interface Request {
    id: string;
    song: string;
    name: string | null;
    state: 'queued' | 'working';
    /** When it was asked for (ISO 8601). */
    asked: string;
    /** The interface's language it goes with, told by its letters: with Cyrillic ones Russian, else English. */
    language: Language;
    /** Whether it is chosen for the home page. */
    onHome: boolean;
}

export type Sent = Schemas['SentTrueRequest'];

async function all(): Promise<Request[]> {
    const requests = await read<Got<'/api/true/requests'>>('/api/true/requests');
    return requests.map(request => ({
        id: request.id,
        song: request.song,
        name: request.name ?? null,
        state: request.status,
        asked: request.createdAt,
        language: /\p{Script=Cyrillic}/u.test(request.song) ? 'ru' : 'en',
        onHome: request.onHome,
    }));
}

/** The requests, read once for the whole page. */
export function useRequests(): Request[] | 'failed' | undefined {
    return useRead(all, 'requests');
}

// The request sent last from this tab, with its key: a sign-in leaves the page and comes back to it.
const sentKey = 'true.request';

export function lastSent(): Sent | null {
    const kept = sessionStorage.getItem(sentKey);
    return kept ? JSON.parse(kept) as Sent : null;
}

export async function ask(request: Schemas['SendTrueRequest']): Promise<Sent> {
    const sent = await send<Sent>('/api/true/requests', request);
    sessionStorage.setItem(sentKey, JSON.stringify(sent));
    return sent;
}

export function tellByEmail(sent: Sent, email: string): Promise<void> {
    return send(`/api/true/requests/${sent.id}/notice`, { key: sent.key, email } satisfies Schemas['TrueNoticeByEmail']);
}

/** Goes to the provider's site; it sends the reader back to this page with the outcome in `notice`. */
export async function signIn(sent: Sent, provider: string): Promise<void> {
    const start = await send<Schemas['TrueSignInStart']>(`/api/true/requests/${sent.id}/sign-in`,
        { key: sent.key, provider, returnPath: window.location.pathname } satisfies Schemas['StartTrueSignIn']);
    window.location.assign(start.redirectUrl);
}
