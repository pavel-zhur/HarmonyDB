// The two themes. Until the reader chooses, the device's; the choice is kept in this browser and put on the page
// before it is drawn (public/boot.js).

import { useEffect, useState } from 'react';

export type Theme = 'light' | 'dark';

const device = window.matchMedia('(prefers-color-scheme: dark)');

function shown(): Theme {
    const chosen = document.documentElement.dataset.theme;
    if (chosen === 'light' || chosen === 'dark') return chosen;
    return device.matches ? 'dark' : 'light';
}

/** The theme shown now, and the way to choose the other. */
export function useTheme(): [Theme, (theme: Theme) => void] {
    const [theme, setTheme] = useState(shown);

    useEffect(() => {
        const follow = () => setTheme(shown());
        device.addEventListener('change', follow);
        return () => device.removeEventListener('change', follow);
    }, []);

    return [theme, chosen => {
        document.documentElement.dataset.theme = chosen;
        localStorage.setItem('theme', chosen);
        setTheme(chosen);
    }];
}
