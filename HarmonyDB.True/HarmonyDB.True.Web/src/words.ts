// The page's language and its words. The language is the address's (/<code>/…): the page comes with it in
// <html lang> (build/pages.ts), and only that language's words are loaded.

import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { languages, type Language } from './languages.ts';
import type { Words } from './lang/en.ts';

declare module 'i18next' {
    interface CustomTypeOptions {
        resources: { translation: Words };
    }
}

const files = import.meta.glob<{ default: Words }>('./lang/*.ts');

/** The language of this page. */
export const language: Language = (() => {
    const code = document.documentElement.lang;
    const found = languages.find(one => one.code === code);
    if (!found) throw new Error(`The page has no language of ours: "${code}"`);
    return found.code;
})();

/** Loads the page's words; the app starts after it. */
export async function loadWords(): Promise<void> {
    const words = (await files[`./lang/${language}.ts`]!()).default;
    await i18n.use(initReactI18next).init({
        lng: language,
        resources: { [language]: { translation: words } },
        interpolation: { escapeValue: false },
    });
}

/** This page's address in another language: the same page, the other prefix. */
export function addressIn(other: Language): string {
    const { pathname, search, hash } = window.location;
    return `/${other}${pathname.slice(language.length + 1) || '/'}${search}${hash}`;
}

/** The reader chose a language: addresses without one lead to it from now on (the web server reads the cookie). */
export function remember(chosen: Language): void {
    document.cookie = `lang=${chosen}; path=/; max-age=31536000; samesite=lax`;
}
