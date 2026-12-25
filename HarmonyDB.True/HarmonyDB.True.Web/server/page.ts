// A page's document: index.html with what is the page's own put in — the language, the head, the page as drawn, and the
// answers it was made of. In the head:
//
//   title, description
//   canonical              this page in this language
//   alternate hreflang     this page in every language, and x-default: the address with no language
//   og:… (og:url: with the view the link shows, as its picture), twitter:card     the preview a messenger shows with its picture (picture.ts), og:locale and the other languages' og:locale:alternate
//   application/ld+json    the song and who plays it, or the artist, as search engines read them (schema.org)
//
// A page there is not has no addresses, and is about nothing.

import type { About } from '../src/head.ts';
import { languages, type Language } from '../src/languages.ts';

export const pictureSize = { width: 1200, height: 630 };

export interface Page {
    language: Language;
    title: string;
    description: string;
    /** The site's origin, the page's path after the language, its picture's address on the site, what of it the link shows (src/head.ts) and what it is about; null when there is no such page. */
    place: { origin: string; rest: string; picture: string; shows: string; about: About | null } | null;
    /** The visit counters' numbers, by the names src/counters.ts reads them by. */
    counters: Record<string, string>;
    body: string;
    answers: Record<string, unknown>;
}

export function escaped(text: string): string {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
}

/** As it may stand in a script element. */
const json = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');

/** What the page is about, by schema.org's names. (An artist is a MusicGroup there, one who plays alone too.) */
function described(about: About, origin: string, url: string): Record<string, unknown> {
    return {
        '@context': 'https://schema.org',
        ...about.is === 'artist' ? { '@type': 'MusicGroup', name: about.name } : {
            '@type': 'MusicRecording',
            name: about.name,
            byArtist: about.artists.map(({ name, address }) => ({ '@type': 'MusicGroup', name, url: origin + address })),
            ...about.language && { inLanguage: about.language },
        },
        url,
    };
}

function headOf({ language, title, description, place, counters }: Page): string {
    const at = (code: string) => escaped(`${place!.origin}/${code}${place!.rest}`);
    return [
        ...(place ? [
            `<link rel="canonical" href="${at(language)}">`,
            ...languages.map(one => `<link rel="alternate" hreflang="${one.code}" href="${at(one.code)}">`),
            `<link rel="alternate" hreflang="x-default" href="${escaped(place.origin + place.rest)}">`,
            `<meta property="og:url" content="${at(language)}${escaped(place.shows)}">`,
            `<meta property="og:image" content="${escaped(place.origin + place.picture)}">`,
            `<meta property="og:image:width" content="${pictureSize.width}">`,
            `<meta property="og:image:height" content="${pictureSize.height}">`,
            '<meta name="twitter:card" content="summary_large_image">',
            ...(place.about ? [`<script type="application/ld+json">${json(described(place.about, place.origin, `${place.origin}/${language}${place.rest}`))}</script>`] : []),
        ] : []),
        '<meta property="og:type" content="website">',
        '<meta property="og:site_name" content="True Chords">',
        `<meta property="og:title" content="${escaped(title)}">`,
        `<meta property="og:description" content="${escaped(description)}">`,
        ...languages.map(one => one.code === language
            ? `<meta property="og:locale" content="${one.locale}">`
            : `<meta property="og:locale:alternate" content="${one.locale}">`),
        ...Object.entries(counters).map(([name, id]) => `<meta name="${name}" content="${escaped(id)}">`),
    ].join('\n    ');
}

export function documentOf(html: string, page: Page): string {
    const marks: Record<string, string> = {
        '__LANG__': page.language,
        '__TITLE__': escaped(page.title),
        '__DESCRIPTION__': escaped(page.description),
        '<!-- true:head -->': headOf(page),
        '<!-- true:page -->': page.body,
        '__ANSWERS__': json(page.answers),
    };
    // all in one pass: what is put in is never looked through for marks
    const found = new Set<string>();
    const whole = html.replace(/__(?:LANG|TITLE|DESCRIPTION|ANSWERS)__|<!-- true:(?:head|page) -->/g, mark => {
        found.add(mark);
        return marks[mark]!;
    });
    for (const mark of Object.keys(marks)) if (!found.has(mark)) throw new Error(`index.html has no ${mark}`);
    return whole;
}
