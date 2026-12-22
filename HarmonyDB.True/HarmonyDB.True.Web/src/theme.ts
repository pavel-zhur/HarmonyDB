// The two themes. Until the reader chooses, the device's; the choice is kept in this browser and put on the page
// before it is drawn (public/boot.js).

import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

const changed = new Set<() => void>();

function device(): MediaQueryList {
    return window.matchMedia('(prefers-color-scheme: dark)');
}

function shown(): Theme {
    const chosen = document.documentElement.dataset.theme;
    if (chosen === 'light' || chosen === 'dark') return chosen;
    return device().matches ? 'dark' : 'light';
}

function follow(change: () => void): () => void {
    const query = device();
    changed.add(change);
    query.addEventListener('change', change);
    return () => {
        changed.delete(change);
        query.removeEventListener('change', change);
    };
}

function choose(theme: Theme): void {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
    for (const change of changed) change();
}

/** The theme shown now, and the way to choose the other. The server does not know it: its page is made as a light one. */
export function useTheme(): [Theme, (theme: Theme) => void] {
    return [useSyncExternalStore(follow, shown, () => 'light'), choose];
}
