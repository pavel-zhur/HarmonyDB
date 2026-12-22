// The strip that tells of the cookies and the visit counters, at the bottom of the window until it is put away; that it
// was is kept in this browser.

import { useSyncExternalStore } from 'react';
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
    if (useSyncExternalStore(follow, seen, () => true)) return null;

    return (
        <section className="cookies" aria-label={t('cookies')}>
            <p>{t('cookies')}</p>
            <button type="button" onClick={putAway}>{t('cookiesSeen')}</button>
        </section>
    );
}
