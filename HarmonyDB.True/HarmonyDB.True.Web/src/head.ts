// What a page says of itself in its head: its title and its description, whom or what it is about,
// and whether there is such a page at all.

import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { countPage } from './counters.ts';

/** A song or an artist, for search engines (server/page.ts); the addresses are the pages' in this language. */
export type About =
    | { is: 'song'; name: string; artists: { name: string; address: string }[]; language: string | null }
    | { is: 'artist'; name: string };

export interface Head {
    title: string;
    description: string;
    about: About | null;
    /** The address of the picture its link is shown with; null: the site's own. */
    picture: string | null;
    /** What of the page its link shows, as the address has it ("?view=tabs"); empty: the page as it is. */
    shows: string;
    /** There is nothing at this address. */
    missing: boolean;
}

/** The head of the page drawn last: the server puts it into the page (render.tsx). */
export const drawn: { head: Head | null } = { head: null };

/** The page's title (the site's name is added to it) and its description; without one, the site's own. */
export function useHead(title: string, { description, about = null, picture = null, shows = '', missing = false }: Partial<Omit<Head, 'title'>> = {}): void {
    const { t } = useTranslation();
    const { pathname } = useLocation();
    const whole = `${title} | ${t('title')}`;
    if (import.meta.env.SSR) drawn.head = { title: whole, description: description ?? t('description'), about, picture, shows, missing };

    useEffect(() => {
        document.title = whole;
        countPage();
    }, [whole, pathname]);
}
