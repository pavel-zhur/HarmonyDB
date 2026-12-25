// How large each view of a song is drawn: two fingers on it, or Ctrl and the wheel. Kept in this browser, each view's its
// own. What is under the fingers stays under them. A view that takes long to draw is stretched while the fingers move,
// and drawn when they leave.

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

const LEAST = 0.5, MOST = 3;
/** Drawn anew only when the fingers leave. */
const SLOW = new Set(['score', 'lead']);
/** The time line stretches in time, by itself. */
const OWN = new Set(['time']);
/** What a finger may be on: it keeps its place on the screen. */
const PIECES = '.chords-line, .ar-syllable, .ar-chord, .told > *, .an-gbar, .an-irb, .an-bbar, .an-smeasure:not(.told *), .ls-hit';
const WHEEL_REST_MS = 250;
/** A view may come out of its drawing in several steps, this long after one another. */
const DRAWING_MS = 2000;

const key = (view: string) => `zoom ${view}`;
const within = (value: number) => Math.min(MOST, Math.max(LEAST, value));

export function useZoom(box: RefObject<HTMLElement | null>, view: string): number {
    const [zooms, setZooms] = useState<Record<string, number>>({});
    const zoom = zooms[view] ?? 1;
    const latest = useRef(zoom);
    latest.current = zoom;
    // the piece under the fingers, by its number (a drawing made anew has others in their places), and where it stands
    const held = useRef<{ number: number; top: number } | null>(null);
    // drawn anew, and not yet at rest: what was held is still held
    const settling = useRef(false);
    const keepPlace = useRef(() => {
        const piece = held.current && box.current?.querySelectorAll(PIECES)[held.current.number];
        if (piece) scrollBy(0, piece.getBoundingClientRect().top - held.current!.top);
    }).current;

    // (the server does not know it: the page comes at the common size)
    useEffect(() => {
        held.current = null;
        const kept = Number(localStorage.getItem(key(view)));
        if (kept) setZooms(all => ({ ...all, [view]: within(kept) }));
    }, [view]);

    useLayoutEffect(() => {
        if (!held.current) return;
        keepPlace();
        let drawn: ReturnType<typeof setTimeout>;
        // the page moved by hand is let go
        const letGo = () => {
            settling.current = false;
            clearTimeout(drawn);
            watch.disconnect();
            placed.disconnect();
        };
        // (a long drawing ends after its time is out: the place is looked at once more)
        const turned = (event: WheelEvent) => {
            if (!event.ctrlKey) letGo();
        };
        const wait = () => {
            settling.current = true;
            clearTimeout(drawn);
            drawn = setTimeout(() => {
                keepPlace();
                letGo();
            }, DRAWING_MS);
        };
        const watch = new ResizeObserver(() => {
            keepPlace();
            wait();
        });
        watch.observe(box.current!);
        // (the score's bars are put in their places after its drawing)
        const placed = new MutationObserver(keepPlace);
        placed.observe(box.current!, { subtree: true, attributeFilter: ['style'] });
        wait();
        addEventListener('touchstart', letGo, { passive: true });
        addEventListener('wheel', turned, { passive: true });
        return () => {
            letGo();
            removeEventListener('touchstart', letGo);
            removeEventListener('wheel', turned);
        };
    }, [zoom]);

    useEffect(() => {
        const element = box.current;
        if (!element || OWN.has(view)) return;
        let gesture: { from: number; value: number; spread: number; y: number; stretched: HTMLElement | null } | null = null;
        let drawing = 0;
        let rest: ReturnType<typeof setTimeout> | undefined;
        let fingers = new AbortController();

        const begin = (x: number, y: number, spread: number) => {
            const stretched = SLOW.has(view) ? element.firstElementChild as HTMLElement | null : null;
            gesture = { from: latest.current, value: latest.current, spread, y, stretched };
            if (stretched) {
                const place = stretched.getBoundingClientRect();
                const size = place.width / stretched.offsetWidth;      // (the site's own: src/scale.ts)
                stretched.style.transformOrigin = `${(x - place.left) / size}px ${(y - place.top) / size}px`;
            }
            // (the one nearest to the fingers: they may stand between two)
            if (settling.current && held.current) return;
            let nearest = Infinity;
            held.current = null;
            element.querySelectorAll(PIECES).forEach((piece, number) => {
                const { left, right, top, bottom } = piece.getBoundingClientRect();
                const away = Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
                if (away < nearest) {
                    nearest = away;
                    held.current = { number, top };
                }
            });
        };
        const go = (value: number) => {
            if (!gesture) return;
            gesture.value = within(value);
            if (gesture.stretched) gesture.stretched.style.transform = `scale(${gesture.value / gesture.from})`;
            // (the fingers move oftener than the page is drawn)
            else drawing ||= requestAnimationFrame(() => {
                drawing = 0;
                const value = gesture?.value;
                if (value) setZooms(all => ({ ...all, [view]: value }));
            });
        };
        const finish = () => {
            fingers.abort();
            if (!gesture) return;
            const { from, value, y, stretched } = gesture;
            gesture = null;
            if (stretched) {
                // (where the stretching has brought it)
                if (held.current) held.current.top = y + (held.current.top - y) * value / from;
                stretched.style.transform = stretched.style.transformOrigin = '';
            }
            setZooms(all => ({ ...all, [view]: value }));
            localStorage.setItem(key(view), String(value));
        };

        const spread = ({ touches: [one, other] }: TouchEvent) => Math.max(1, Math.hypot(one!.clientX - other!.clientX, one!.clientY - other!.clientY));
        const start = (event: TouchEvent) => {
            const [one, other] = event.touches;
            if (event.touches.length !== 2) return;
            begin((one!.clientX + other!.clientX) / 2, (one!.clientY + other!.clientY) / 2, spread(event));
            // heard on what the fingers are on: a view drawn anew under them may take it off the page
            fingers = new AbortController();
            for (const target of new Set([one!.target, other!.target])) {
                target.addEventListener('touchmove', move as EventListener, { passive: false, signal: fingers.signal });
                target.addEventListener('touchend', finish, { signal: fingers.signal });
                target.addEventListener('touchcancel', finish, { signal: fingers.signal });
            }
        };
        const move = (event: TouchEvent) => {
            if (!gesture || event.touches.length !== 2) return;
            if (event.cancelable) event.preventDefault();
            go(gesture.from * spread(event) / gesture.spread);
        };
        const wheel = (event: WheelEvent) => {
            if (!event.ctrlKey) return;
            event.preventDefault();
            if (!gesture) begin(event.clientX, event.clientY, 1);
            go(gesture!.value * 1.0015 ** -event.deltaY);
            clearTimeout(rest);
            rest = setTimeout(finish, WHEEL_REST_MS);
        };
        element.addEventListener('touchstart', start, { passive: true });
        element.addEventListener('wheel', wheel, { passive: false });
        return () => {
            clearTimeout(rest);
            finish();
            element.removeEventListener('touchstart', start);
            element.removeEventListener('wheel', wheel);
        };
    }, [box, view]);

    return zoom;
}
