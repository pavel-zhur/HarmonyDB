// True's pages: every address that is not a file and not the API's (docker/nginx.conf) is answered here, with the page
// already made — its words, its chords, its head — so that whoever does not run the app sees it whole: a search
// engine, a messenger's preview.
//
//   /<code>/…       that language's page; 404 when there is nothing at the address, 503 when the API did not answer
//   /robots.txt, /sitemap.xml   for search engines
//   /pictures/<artist>/<song>.png, /pictures/<artist>/<song>/<view>.png, /pictures/<code>.png   the picture a link to a song,
//                   to a view of it (src/places.ts), to another page is shown with
//   anything else   sent to the same address in the reader's language: the one they chose (the cookie "lang"), else the
//                   first of ours their browser asks for, else the source
//
// Environment:
//   TRUE_SITE_ORIGIN   the address the site is opened at, e.g. https://… (no slash at the end)
//   TRUE_API           shelf-api, inside; it is asked as a guest, and told the reader's address (X-Forwarded-For)
//   TRUE_GOOGLE_TAG_ID, TRUE_YANDEX_METRIKA_ID   the visit counters' numbers (src/counters.ts); empty: no such counter

import { AsyncLocalStorage } from 'node:async_hooks';
import { readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { Worker } from 'node:worker_threads';
import { languages, source, type Language } from '../src/languages.ts';
import { documentOf, escaped } from './page.ts';
import type { Answered, Asked } from './pictures.ts';

const origin = process.env.TRUE_SITE_ORIGIN ?? '';
if (!/^https?:\/\/[A-Za-z0-9.-]+(:[0-9]+)?$/.test(origin)) throw new Error(`TRUE_SITE_ORIGIN is not set right: '${origin}'`);
const api = process.env.TRUE_API ?? '';
if (!/^https?:\/\/[^/]+$/.test(api)) throw new Error(`TRUE_API is not set right: '${api}'`);

function counter(setting: string, form: RegExp): string {
    const id = process.env[setting] ?? '';
    if (id && !form.test(id)) throw new Error(`${setting} is not set right: '${id}'`);
    return id;
}
const counters = Object.fromEntries(Object.entries({
    'google-tag': counter('TRUE_GOOGLE_TAG_ID', /^G-[A-Z0-9]+$/),
    'yandex-metrika': counter('TRUE_YANDEX_METRIKA_ID', /^[0-9]+$/),
}).filter(([, id]) => id));

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');

/** The address of the reader whose page is being made. */
const reader = new AsyncLocalStorage<string>();

type Render = typeof import('../src/render.tsx');

// a module of its own for each language: asked for by an address of its own
const renders = new Map<string, Render>();
for (const { code } of languages) {
    const render = await import(/* @vite-ignore */ new URL(`./render.js?${code}`, import.meta.url).href) as Render;
    render.reachBy((address, init) => {
        const headers = new Headers(init?.headers);
        headers.set('X-Forwarded-For', reader.getStore()!);
        return fetch(api + address, { ...init, headers, signal: AbortSignal.timeout(10_000) });
    });
    renders.set(code, render);
}

/** How many letters of a song's page stand in a row: on a phone, and elsewhere. The browser sets it right where it is otherwise. */
const PHONE = 32, WIDE = 115;
const columnsOf = (request: IncomingMessage) => (/Mobi/.test(request.headers['user-agent'] ?? '') ? PHONE : WIDE);

function languageOf(request: IncomingMessage): Language {
    const chosen = /(?:^|;\s*)lang=([a-z]+)/.exec(request.headers.cookie ?? '')?.[1];
    const asked = (request.headers['accept-language'] ?? '').split(',').map(one => one.trim().split(/[-;]/)[0]!.toLowerCase());
    for (const code of [chosen, ...asked]) {
        const ours = languages.find(one => one.code === code);
        if (ours) return ours.code;
    }
    return source;
}

/** All the pages, each in every language. */
async function sitemap(): Promise<string> {
    const pages = await renders.get(source)!.pages();
    const entries = pages.flatMap(({ address, since }) => {
        const rest = address.slice(source.length + 1);
        const others = languages.map(one => `<xhtml:link rel="alternate" hreflang="${one.code}" href="${escaped(`${origin}/${one.code}${rest}`)}"/>`).join('');
        return languages.map(one => `<url><loc>${escaped(`${origin}/${one.code}${rest}`)}</loc>${since ? `<lastmod>${since.slice(0, 10)}</lastmod>` : ''}${others}</url>`);
    });
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join('\n')}\n</urlset>\n`;
}

const painter = new Worker(new URL('./pictures.js', import.meta.url));
const painted = new Map<number, { resolve: (picture: Uint8Array) => void; reject: (reason: unknown) => void }>();
let asked = 0;
painter.on('message', (answer: Answered) => {
    const { resolve, reject } = painted.get(answer.id)!;
    painted.delete(answer.id);
    if ('picture' in answer) resolve(answer.picture);
    else reject(answer.failed);
});
const paint = (what: Asked) => new Promise<Uint8Array>((resolve, reject) => {
    painted.set(++asked, { resolve, reject });
    painter.postMessage({ id: asked, asked: what });
});

/** The picture at this address; null when there is none. */
async function pictureAt(address: string): Promise<Uint8Array | null> {
    const site = languages.find(({ code }) => address === `/pictures/${code}.png`);
    if (site) return paint({ site: await renders.get(site.code)!.sitePictured(new URL(`${origin}/${site.code}/`), WIDE) });
    // (a picture with words of a language says which)
    const said = languages.find(({ code }) => address.endsWith(`-${code}.png`))?.code ?? source;
    const song = await renders.get(said)!.pictured(address);
    return song && paint({ song });
}

async function answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const asked = request.url ?? '/';
    const address = new URL(origin + asked);

    if (address.pathname === '/robots.txt') {
        response.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }).end(`User-agent: *\nDisallow:\n\nSitemap: ${origin}/sitemap.xml\n`);
        return;
    }
    if (address.pathname === '/sitemap.xml') {
        const map = await sitemap();
        response.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'no-cache' }).end(map);
        return;
    }

    if (address.pathname.startsWith('/pictures/')) {
        const picture = await pictureAt(address.pathname);
        if (picture) response.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' }).end(picture);
        else response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('404');
        return;
    }

    const language = languages.find(one => one.code === address.pathname.split('/')[1])?.code;
    if (!language) {
        response.writeHead(302, { 'Location': `/${languageOf(request)}${asked}`, 'Cache-Control': 'no-store', 'Vary': 'Accept-Language, Cookie' }).end();
        return;
    }

    const { body, head, answers } = await renders.get(language)!.draw(address, columnsOf(request));
    const page = documentOf(html, {
        language,
        title: head.title,
        description: head.description,
        place: head.missing ? null : {
            origin,
            rest: address.pathname.slice(language.length + 1).replace(/\/+$/, '') || '/',
            picture: head.picture ?? `/pictures/${language}.png`,
            shows: head.shows,
            about: head.about,
        },
        counters,
        body,
        answers,
    });
    const status = Object.values(answers).includes('failed') ? 503 : head.missing ? 404 : 200;
    response.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', 'Vary': 'User-Agent' }).end(page);
}

const server = createServer((request, response) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
        response.writeHead(405, { Allow: 'GET, HEAD' }).end();
        return;
    }
    const from = String(request.headers['x-forwarded-for'] ?? request.socket.remoteAddress);
    reader.run(from, () => answer(request, response)).catch((error: unknown) => {
        console.error('%s', request.url, error);
        response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }).end('500');
    });
});
server.listen(8080);
process.on('SIGTERM', () => server.close(() => process.exit(0)));
