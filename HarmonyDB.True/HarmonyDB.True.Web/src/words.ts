// The page's language and its words. The language is the address's (/<code>/…): the page comes with it in
// <html lang>, and only that language's words are loaded. On the server each language has this module to itself, asked for by
// the language's code (render.js?<code>: server/server.ts).

import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { languages, type Language } from './languages.ts';
import type { Words } from './lang/en.ts';
import type { analysis } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/i18n/en/analysis';
import type { en as Shelf } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/i18n/en';

declare module 'i18next' {
    // the app's own words; and the shelf's, which its views and its player say through a dictionary of their own (song/work.tsx)
    interface CustomTypeOptions {
        resources: { translation: Words & Omit<typeof Shelf, keyof Words> };
    }
}

const files = import.meta.glob<{ default: Words }>('./lang/*.ts');
/** What the arrangement's page says (the shelf's ArrangementPage.tsx): it is drawn with the page. */
const shelfs = import.meta.glob<{ analysis: typeof analysis }>('../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/i18n/*/analysis.ts');

/** The language of this page. */
export const language: Language = (() => {
    const code = import.meta.env.SSR ? new URL(import.meta.url).search.slice(1) : document.documentElement.lang;
    const found = languages.find(one => one.code === code);
    if (!found) throw new Error(`The page has no language of ours: "${code}"`);
    return found.code;
})();

/** Loads the page's words; the app starts after it. */
export async function loadWords(): Promise<void> {
    const [{ default: words }, { analysis }] = await Promise.all([
        files[`./lang/${language}.ts`]!(), shelfs[`../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/i18n/${language}/analysis.ts`]!(),
    ]);
    await i18n.use(initReactI18next).init({
        lng: language,
        resources: { [language]: { translation: { ...analysis, ...words } } },
        interpolation: { escapeValue: false },
    });
}

/** A page's address in another language: the same page, the other prefix. */
export function addressIn(other: Language, { pathname, search }: { pathname: string; search: string }): string {
    return `/${other}${pathname.slice(language.length + 1) || '/'}${search}`;
}

/** The reader chose a language: addresses without one lead to it from now on (the server reads the cookie). */
export function remember(chosen: Language): void {
    document.cookie = `lang=${chosen}; path=/; max-age=31536000; samesite=lax`;
}
