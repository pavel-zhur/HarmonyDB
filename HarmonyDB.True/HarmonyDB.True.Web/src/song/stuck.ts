// The views and the tools above a song's view, kept at the page's top. In their place they are pictures with their names;
// scrolled past, pictures only: the names go up with the page, and nothing under them moves.
//
//   const { mark, bar, short } = useStuck([what changes the bar's size]);
//   <div ref={mark} /> right before <div ref={bar} className={short ? 'song-above short' : 'song-above'}>

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

const useBrowserLayoutEffect = import.meta.env.SSR ? useEffect : useLayoutEffect;

export function useStuck(sized: unknown[]): { mark: RefObject<HTMLDivElement>; bar: RefObject<HTMLDivElement>; short: boolean; toViewsStart: () => void } {
    const mark = useRef<HTMLDivElement>(null);
    const bar = useRef<HTMLDivElement>(null);
    const [short, setShort] = useState(false);
    /** By how much the bar is lower without the names, in the page's own pixels (the site may be drawn larger: src/scale.ts). */
    const lost = useRef(0);

    const look = useCallback(() => {
        const size = Number(getComputedStyle(document.documentElement).getPropertyValue('--ui-scale') || 1);
        // (half a pixel: a scroll stops at whole ones)
        setShort(mark.current!.getBoundingClientRect().top <= 0.5 - lost.current * size);
    }, []);
    const measure = useCallback(() => {
        const element = bar.current!, was = element.classList.contains('short');
        element.classList.remove('short');
        const whole = element.offsetHeight;
        element.classList.add('short');
        lost.current = whole - element.offsetHeight;
        element.classList.toggle('short', was);
        element.style.setProperty('--lost', `${lost.current}px`);
        look();
    }, [look]);

    useBrowserLayoutEffect(measure, sized);
    useEffect(() => {
        const watch = new ResizeObserver(measure);
        watch.observe(mark.current!);
        void document.fonts.ready.then(() => mark.current && measure());
        addEventListener('scroll', look, { passive: true });
        return () => {
            watch.disconnect();
            removeEventListener('scroll', look);
        };
    }, [measure, look]);

    /** Scrolled past: back to where the view begins, right under the pictures. */
    const toViewsStart = () => {
        const size = Number(getComputedStyle(document.documentElement).getPropertyValue('--ui-scale') || 1);
        const by = mark.current!.getBoundingClientRect().top + lost.current * size;
        if (by < 0) scrollBy({ top: by, behavior: 'instant' });
    };
    return { mark, bar, short, toViewsStart };
}
