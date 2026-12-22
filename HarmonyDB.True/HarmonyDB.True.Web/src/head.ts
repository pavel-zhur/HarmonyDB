// What a page says of itself in its head: its title and its description, and whether there is such a page at all.

import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { countPage } from './counters.ts';

export interface Head {
    title: string;
    description: string;
    /** There is nothing at this address. */
    missing: boolean;
}

/** The head of the page drawn last: the server puts it into the page (render.tsx). */
export const drawn: { head: Head | null } = { head: null };

/** The page's title (the site's name is added to it) and its description; without one, the site's own. */
export function useHead(title: string, { description, missing = false }: { description?: string; missing?: boolean } = {}): void {
    const { t } = useTranslation();
    const { pathname } = useLocation();
    const whole = `${title} | ${t('title')}`;
    if (import.meta.env.SSR) drawn.head = { title: whole, description: description ?? t('description'), missing };

    useEffect(() => {
        document.title = whole;
        countPage();
    }, [whole, pathname]);
}
