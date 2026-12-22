// A page for each language. The language is in the address: /<code>/… is that language's page, and an address with
// no language sends the reader to theirs (docker/nginx.conf). From index.html the build makes <code>/index.html for
// every language, each with its own <html lang>, title and description, and in its head:
//
//   canonical              this page in this language
//   alternate hreflang     this page in every language, and x-default: the address with no language
//   og:…                   the preview a messenger shows, og:locale and the other languages' og:locale:alternate
//
// The site's origin and the page's path are known only when the page is asked for: the web server puts them in (SSI,
// docker/nginx.conf: $site_origin, $page_rest; an address it cannot read gets none of the address tags). And
// languages.conf, the web server's part of the same list: which language a reader with no language in the address
// gets — the one they chose (the cookie "lang"), else the first of ours their browser asks for, else the source.

import type { Plugin } from 'vite';
import { languages, source, type Language } from '../src/languages.ts';
import { words } from './words.ts';

/** Where a page is: the site's origin and the page's path after the language, and what wraps the tags made of them. */
interface Place {
    origin: string;
    rest: string;
    known: (tags: string) => string;
}

const asked: Place = {
    origin: '<!--# echo var="site_origin" -->',
    rest: '<!--# echo var="page_rest" -->',
    known: tags => `<!--# if expr="$page_rest" -->\n    ${tags}\n    <!--# endif -->`,
};

function escaped(text: string): string {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
}

function page(html: string, language: Language, place: Place): string {
    const { title, description } = words[language];
    const here = `${place.origin}/${language}${place.rest}`;
    const addresses = [
        `<link rel="canonical" href="${here}">`,
        ...languages.map(one => `<link rel="alternate" hreflang="${one.code}" href="${place.origin}/${one.code}${place.rest}">`),
        `<link rel="alternate" hreflang="x-default" href="${place.origin}${place.rest}">`,
        `<meta property="og:url" content="${here}">`,
    ];
    const preview = [
        '<meta property="og:type" content="website">',
        '<meta property="og:site_name" content="True Chords">',
        `<meta property="og:title" content="${escaped(title)}">`,
        `<meta property="og:description" content="${escaped(description)}">`,
        ...languages.map(one => one.code === language
            ? `<meta property="og:locale" content="${one.locale}">`
            : `<meta property="og:locale:alternate" content="${one.locale}">`),
    ];
    const head = [place.known(addresses.join('\n    ')), ...preview].join('\n    ');

    const marks: Record<string, string> = {
        '__LANG__': language,
        '__TITLE__': escaped(title),
        '__DESCRIPTION__': escaped(description),
        '<!-- true:head -->': head,
    };
    for (const [mark, value] of Object.entries(marks)) {
        if (!html.includes(mark)) throw new Error(`index.html has no ${mark}`);
        html = html.replace(mark, () => value);
    }
    return html;
}

function redirect(): string {
    const codes = languages.map(one => one.code);
    return [
        '# Made by the build (build/pages.ts) from the list of languages: the language of a reader whose address has none.',
        'map $http_accept_language $browser_lang {',
        `    default ${source};`,
        `    "~(?:^|,)\\s*(?<accepted_lang>${codes.join('|')})\\b" $accepted_lang;`,
        '}',
        'map $cookie_lang $reader_lang {',
        '    default $browser_lang;',
        ...codes.map(code => `    ${code} ${code};`),
        '}',
        '',
    ].join('\n');
}

export function pages(): Plugin {
    return {
        name: 'true-pages',
        enforce: 'post',

        // `npm run dev`: the page of the address's language, with the addresses as they are there
        transformIndexHtml: {
            order: 'pre',
            handler(html, context) {
                if (!context.server) return html;
                const [, first = '', ...others] = (context.originalUrl ?? '/').split(/[?#]/)[0]!.split('/');
                const language = languages.find(one => one.code === first)?.code ?? source;
                const rest = `/${others.join('/')}`;
                return page(html, language, { origin: '', rest, known: tags => tags });
            },
        },

        generateBundle(_, bundle) {
            const built = bundle['index.html'];
            if (!built || built.type !== 'asset') throw new Error('The build made no index.html');
            for (const { code } of languages) {
                this.emitFile({ type: 'asset', fileName: `${code}/index.html`, source: page(String(built.source), code, asked) });
            }
            delete bundle['index.html'];
            this.emitFile({ type: 'asset', fileName: 'languages.conf', source: redirect() });
        },
    };
}
