// A page drawn on the server, in one language: each language has this module to itself (server/server.ts), for the
// language and its words are the module's own (words.ts).

import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouterProvider, createStaticHandler, createStaticRouter } from 'react-router';
import i18n from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { Answers, drawFrom } from './answers.ts';
import { drawn, type Head } from './head.ts';
import { picturedOf, type Pictured, type SitePictured } from './pictured.ts';
import { artistAddress, home, privacyAddress, requestsAddress, songAddress, songPictureAddress, songsAddress } from './places.ts';
import { routes } from './routes.tsx';
import { allSongs } from './songs.ts';
import { views } from './song/views.ts';
import { loadWords } from './words.ts';

export interface Drawn {
    body: string;
    head: Head;
    /** What the page was made of, for the app in the browser. */
    answers: Record<string, unknown>;
}

await loadWords();
const handler = createStaticHandler(routes);

/** The page at this address, with all it reads; `columns`: how wide the reader's page may be, in letters of a song's page. */
export async function draw(address: URL, columns: number): Promise<Drawn> {
    const context = await handler.query(new Request(address));
    if (context instanceof Response) throw new Error(`${address.pathname}: the routes answered ${context.status} themselves`);
    const router = createStaticRouter(handler.dataRoutes, context);
    const answers = new Answers({ columns });

    // what it reads may show what else it needs (a song, then its chords): until it asks for nothing new
    for (;;) {
        const asked = answers.reading.size;
        drawFrom(answers);
        drawn.head = null;
        const body = renderToString(
            <StrictMode>
                <I18nextProvider i18n={i18n}>
                    <StaticRouterProvider router={router} context={context} hydrate={false} />
                </I18nextProvider>
            </StrictMode>,
        );
        const { head } = drawn;
        if (answers.reading.size === asked) {
            if (!head) throw new Error(`${address.pathname}: the page has no head`);
            return { body, head, answers: answers.values };
        }
        await Promise.all(answers.reading.values());
    }
}

/** The addresses of all the pages there are, and when a song came. */
export async function pages(): Promise<{ address: string; since?: string }[]> {
    const songs = await allSongs();
    const artists = new Set(songs.flatMap(song => song.artists).map(artistAddress));
    return [
        ...[home, songsAddress, requestsAddress, privacyAddress, ...artists].map(address => ({ address })),
        ...songs.map(song => ({ address: songAddress(song), since: song.added })),
    ];
}

/** What the picture at this address shows of its song; null when there is no such song, or no such view of it. */
export async function pictured(address: string): Promise<Pictured | null> {
    const [, name, more] = /^(\/pictures\/[^/]+\/[^/]+?)(?:\/([^/]+))?\.png$/.exec(address) ?? [];
    const song = (await allSongs()).find(one => songPictureAddress(one) === `${name}.png`);
    const [asked = 'arrangement', number] = more?.split('-') ?? [], view = views.find(one => one === asked);
    const part = view === 'tabs' && number ? Number(number) - 1 : null;
    return song && view && songPictureAddress(song, view, part) === address ? picturedOf(song, view, part) : null;
}

/** The home page's words and small drawings (SVG, with the classes home.css colours): what a song is worked out from, and what comes out. */
export async function sitePictured(address: URL, columns: number): Promise<SitePictured> {
    const { body } = await draw(address, columns);
    const [taken = '', after = ''] = body.split('class="box claude"'), made = /<ol class="seven">.*?<\/ol>/s.exec(after)?.[0] ?? '';
    const drawings = (html: string) => [...html.matchAll(/<svg class="(?:pic|wave)".*?<\/svg>/gs)].map(([drawing]) => drawing);
    return { says: i18n.t('lead'), taken: drawings(taken), made: drawings(made) };
}

export { reachBy } from './api.ts';
