// A page's document: index.html with what is the page's own put in — the language, the head, the page as drawn, and the
// answers it was made of. In the head:
//
//   title, description
//   canonical              this page in this language
//   alternate hreflang     this page in every language, and x-default: the address with no language
//   og:…                   the preview a messenger shows, og:locale and the other languages' og:locale:alternate
//
// A page there is not has no addresses.

import { languages, type Language } from '../src/languages.ts';

export interface Page {
    language: Language;
    title: string;
    description: string;
    /** The site's origin and the page's path after the language; null when there is no such page. */
    place: { origin: string; rest: string } | null;
    /** The visit counters' numbers, by the names src/counters.ts reads them by. */
    counters: Record<string, string>;
    body: string;
    answers: Record<string, unknown>;
}

export function escaped(text: string): string {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
}

function headOf({ language, title, description, place, counters }: Page): string {
    const at = (code: string) => escaped(`${place!.origin}/${code}${place!.rest}`);
    return [
        ...(place ? [
            `<link rel="canonical" href="${at(language)}">`,
            ...languages.map(one => `<link rel="alternate" hreflang="${one.code}" href="${at(one.code)}">`),
            `<link rel="alternate" hreflang="x-default" href="${escaped(place.origin + place.rest)}">`,
            `<meta property="og:url" content="${at(language)}">`,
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
        '__ANSWERS__': JSON.stringify(page.answers).replace(/</g, '\\u003c'),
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
