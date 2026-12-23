// The keys t() knows are the English texts'. In a file of its own: a site that takes parts of this app (True) has texts of
// its own besides, and says so itself.

import type { en } from './en';

declare module 'i18next' {
    interface CustomTypeOptions {
        defaultNS: 'translation';
        resources: { translation: typeof en };
    }
}
