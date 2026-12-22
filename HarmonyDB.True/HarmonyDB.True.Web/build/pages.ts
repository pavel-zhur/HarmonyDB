// `npm run dev`: the page of the address's language, empty — the app makes it in the browser. Built, the pages are made
// by the server (server/server.ts).

import type { Plugin } from 'vite';
import { documentOf } from '../server/page.ts';
import { languages, source } from '../src/languages.ts';
import { words } from './words.ts';

export function pages(): Plugin {
    return {
        name: 'true-pages',
        apply: 'serve',
        transformIndexHtml: {
            order: 'pre',
            handler(html, context) {
                const code = (context.originalUrl ?? '/').split(/[/?#]/)[1];
                const language = languages.find(one => one.code === code)?.code ?? source;
                const { title, description } = words[language];
                return documentOf(html, { language, title, description, place: null, counters: {}, body: '', answers: {} });
            },
        },
    };
}
