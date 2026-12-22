// The visit counters: Google Analytics and Yandex Metrika, each on when the server names its number in the page's head
// (TRUE_GOOGLE_TAG_ID, TRUE_YANDEX_METRIKA_ID: server/server.ts). Both are told of every page opened, also of those the
// app opens itself; neither records what a visitor does or types on a page. They start only when the visitor has agreed
// (CookieStrip.tsx); the answer is kept in this browser.

import { useSyncExternalStore } from 'react';

type Told = { (...told: unknown[]): void; a?: unknown[]; l?: number };

declare global {
    interface Window {
        dataLayer?: unknown[];
        ym?: Told;
    }
}

function numberOf(name: string): string | undefined {
    return document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)?.content;
}

function load(address: string): void {
    const script = document.createElement('script');
    script.async = true;
    script.src = address;
    document.head.append(script);
}

/** Google's tag; the answer tells it of a page. */
function google(id: string): () => void {
    const kept: unknown[] = window.dataLayer = [];
    // it reads the calls as `arguments` objects, not as arrays
    function gtag(..._: unknown[]) {
        // eslint-disable-next-line prefer-rest-params
        kept.push(arguments);
    }
    gtag('js', new Date());
    gtag('config', id, { send_page_view: false });
    load(`https://www.googletagmanager.com/gtag/js?id=${id}`);
    return () => gtag('event', 'page_view', { page_location: window.location.href, page_title: document.title });
}

/** Yandex's counter; the answer tells it of a page. */
function yandex(id: string): () => void {
    const calls: unknown[] = [];
    const ym: Told = (...told) => { calls.push(told); };
    ym.a = calls;
    ym.l = Date.now();
    window.ym = ym;
    window.ym(Number(id), 'init', { defer: true, clickmap: false, webvisor: false, trackLinks: true, accurateTrackBounce: true });
    load('https://mc.yandex.ru/metrika/tag.js');
    return () => window.ym!(Number(id), 'hit', window.location.href, { title: document.title });
}

type Answer = 'yes' | 'no';

const changed = new Set<() => void>();
let tell: (() => void)[] = [];
let last: string | undefined;

function answered(): Answer | null {
    return localStorage.getItem('cookies') as Answer | null;
}

/** Starts the counters the page's head names, if the visitor has agreed. */
export function startCounters(): void {
    if (answered() !== 'yes') return;
    const googleId = numberOf('google-tag');
    const yandexId = numberOf('yandex-metrika');
    tell = [...(googleId ? [google(googleId)] : []), ...(yandexId ? [yandex(yandexId)] : [])];
}

/** A page is shown, its title already its own (head.ts): it is counted, once until another is opened. */
export function countPage(): void {
    const { pathname } = window.location;
    if (pathname === last) return;
    last = pathname;
    for (const one of tell) one();
}

function follow(change: () => void): () => void {
    changed.add(change);
    return () => { changed.delete(change); };
}

function give(answer: Answer): void {
    localStorage.setItem('cookies', answer);
    startCounters();
    // the page the answer was given on
    for (const one of tell) one();
    for (const change of changed) change();
}

/** The visitor's answer about cookies, null until there is one, and the way to give it. The server does not know it. */
export function useAnswer(): [Answer | null | undefined, (answer: Answer) => void] {
    return [useSyncExternalStore<Answer | null | undefined>(follow, answered, () => undefined), give];
}
