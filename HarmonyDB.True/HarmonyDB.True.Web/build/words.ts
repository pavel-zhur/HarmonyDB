// Every language's words, for the build (the app loads only its page's: src/words.ts). A language without its words
// here does not compile.

import type { Language } from '../src/languages.ts';
import type { Words } from '../src/lang/en.ts';
import en from '../src/lang/en.ts';
import ru from '../src/lang/ru.ts';

export const words: Record<Language, Words> = { en, ru };
