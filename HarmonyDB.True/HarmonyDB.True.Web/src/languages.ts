// The languages of the interface: the one list (the app, the build's pages and the web server's redirect all come
// from it). Only the interface is translated; songs are shown as they are. A language added here needs its words
// (src/lang/<code>.ts, build/words.ts): the build stops without them.
//
//   code     in the address (/<code>/…) and in <html lang>
//   name     in its own language, as the switch shows it
//   locale   for og:locale

export const languages = [
    { code: 'en', name: 'English', locale: 'en_US' },
    { code: 'ru', name: 'Русский', locale: 'ru_RU' },
] as const;

export type Language = typeof languages[number]['code'];

/** The language the words are written in first, and the one a reader with none of ours gets. */
export const source: Language = 'en';
