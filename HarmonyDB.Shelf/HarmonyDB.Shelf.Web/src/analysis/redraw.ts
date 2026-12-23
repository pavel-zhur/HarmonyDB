// What is drawn with the design's colours read at drawing (a canvas, the score) is drawn again when the theme changes —
// the system's, or the one chosen in the profile — and, on a canvas, when its box changes size.
//
//   useRedraw(box, draw, settled)      settled, ms: what takes long to draw is drawn again once the box has stood still this long

import { useEffect, type RefObject } from 'react';

export function useThemeChange(onChange: () => void): void {
    useEffect(() => {
        const scheme = matchMedia('(prefers-color-scheme: dark)');
        scheme.addEventListener('change', onChange);
        const chosen = new MutationObserver(onChange);
        chosen.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
        return () => {
            scheme.removeEventListener('change', onChange);
            chosen.disconnect();
        };
    }, [onChange]);
}

export function useRedraw(box: RefObject<HTMLElement | null>, draw: () => void, settled = 0): void {
    useThemeChange(draw);
    useEffect(() => {
        const el = box.current;
        if (!el) return;
        let first = true, still: ReturnType<typeof setTimeout> | undefined;
        const resized = new ResizeObserver(() => {
            clearTimeout(still);
            if (first || !settled) draw();
            else still = setTimeout(draw, settled);
            first = false;
        });
        resized.observe(el);
        return () => {
            clearTimeout(still);
            resized.disconnect();
        };
    }, [box, draw, settled]);
}
