// The strip that tells of the cookies and the visit counters, at the bottom of the window until it is put away; that it
// was is kept in this browser.

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

const changed = new Set<() => void>();

function follow(change: () => void): () => void {
    changed.add(change);
    return () => { changed.delete(change); };
}

function seen(): boolean {
    return localStorage.getItem('cookies') === 'seen';
}

function putAway(): void {
    localStorage.setItem('cookies', 'seen');
    for (const change of changed) change();
}

export function CookieStrip() {
    const { t } = useTranslation();
    // the server does not know it: its page has no strip
    const away = useSyncExternalStore(follow, seen, () => true);
    const strip = useRef<HTMLElement>(null);

    // what else stands at the window's bottom (a song's player) stands above it
    useEffect(() => {
        if (!strip.current) return;
        const root = document.documentElement.style;
        const measured = new ResizeObserver(() => root.setProperty('--strip', `${strip.current?.offsetHeight ?? 0}px`));
        measured.observe(strip.current);
        return () => {
            measured.disconnect();
            root.removeProperty('--strip');
        };
    }, [away]);
    if (away) return null;

    return (
        <section className="cookies" ref={strip} aria-label={t('cookies')}>
            <p>{t('cookies')}</p>
            <button type="button" onClick={putAway}>{t('cookiesSeen')}</button>
        </section>
    );
}
