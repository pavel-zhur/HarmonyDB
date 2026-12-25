// The views and the tools above a song's view, kept at the page's top. On a phone they take four rows, pictures with
// their names; as the page is scrolled past them, the pictures come together into two rows and the names melt, as far as
// the finger has moved: the bar's lower edge goes up with the page, and nothing under it moves. A wide screen has room
// for the names: there the bar only stays.
//
//   const { mark, bar, toViewsStart } = useStuck([what changes the bar's size]);
//   <div ref={mark} /> right before <div className="song-above"><div className="song-bar" ref={bar}>…</div></div>

import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

const useBrowserLayoutEffect = import.meta.env.SSR ? useEffect : useLayoutEffect;

/** How large the site is drawn (src/scale.ts). */
const siteSize = () => Number(getComputedStyle(document.documentElement).getPropertyValue('--ui-scale') || 1);

export function useStuck(sized: unknown[]): { mark: RefObject<HTMLDivElement>; bar: RefObject<HTMLDivElement>; toViewsStart: () => void } {
    const mark = useRef<HTMLDivElement>(null);
    const bar = useRef<HTMLDivElement>(null);
    /** By how much the bar is lower once it has come together, in the page's own pixels; 0: it does not. */
    const lost = useRef(0);

    const look = useCallback(() => {
        if (!lost.current) return;
        const past = -mark.current!.getBoundingClientRect().top / siteSize() / lost.current;
        bar.current!.style.setProperty('--gone', Math.min(1, Math.max(0, past)).toFixed(4));
    }, []);
    /** Where everything in the bar stands with the names and without: song.css draws what is between (.glides). */
    const measure = useCallback(() => {
        const element = bar.current!, tabs = element.querySelector<HTMLElement>('.song-views')!;
        const buttons = [...element.querySelectorAll<HTMLElement>('.song-views > button, .tools > .tool')];
        const places = () => buttons.map(one => [one.offsetLeft, one.offsetTop, one.offsetWidth, one.offsetHeight]);
        // (its place in the page stays as high all the while: the page would be scrolled after it)
        element.classList.remove('glides');
        const whole = element.offsetHeight, from = places(), line = tabs.offsetTop + tabs.offsetHeight;
        const names = buttons.map(one => one.querySelector<HTMLElement>('.named')!.offsetHeight);
        element.classList.add('short');
        const low = element.offsetHeight, to = places();
        element.classList.remove('short');
        lost.current = whole - low;
        element.parentElement!.style.height = `${whole}px`;
        if (!lost.current) return;
        buttons.forEach((one, i) => {
            ['x', 'y', 'w', 'h'].forEach((side, k) => {
                one.style.setProperty(`--${side}0`, `${from[i]![k]}px`);
                one.style.setProperty(`--${side}1`, `${to[i]![k]}px`);
            });
            one.style.setProperty('--name', `${names[i]}px`);
        });
        element.style.setProperty('--h0', `${whole}px`);
        element.style.setProperty('--h1', `${low}px`);
        element.style.setProperty('--line', `${line}px`);
        element.classList.add('glides');
        look();
    }, [look]);

    useBrowserLayoutEffect(measure, sized);
    // (let go together with the page's elements: a size that changes as they leave is not looked at)
    useBrowserLayoutEffect(() => {
        const watch = new ResizeObserver(measure);
        watch.observe(mark.current!);
        // (a button that comes later: Easier.tsx)
        const come = new MutationObserver(measure);
        come.observe(bar.current!.querySelector('.tools')!, { childList: true });
        void document.fonts.ready.then(() => mark.current && measure());
        addEventListener('scroll', look, { passive: true });
        return () => {
            watch.disconnect();
            come.disconnect();
            removeEventListener('scroll', look);
        };
    }, [measure, look]);

    /** Scrolled past: back to where the view begins, right under the bar. */
    const toViewsStart = () => {
        const by = mark.current!.getBoundingClientRect().top + lost.current * siteSize();
        if (by < 0) scrollBy({ top: by, behavior: 'instant' });
    };
    return { mark, bar, toViewsStart };
}
