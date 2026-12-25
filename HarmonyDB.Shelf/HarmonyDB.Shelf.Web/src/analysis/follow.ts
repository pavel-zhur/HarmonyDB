// The open view follows the music: when what is lit leaves the part of the page that is free to read — below the
// header, above the player at the bottom and its "to top" — it is brought back, a quarter of the way down that part, so
// that what comes next is in sight too. At once after a jump, smoothly while playing; not for a while after the person
// scrolls by hand (the wheel, a finger, the keys), so as not to pull the page from under them. When play begins or goes on,
// and when another view is opened while it plays, what sounds is brought into sight at once. In the text with chords
// and in the arrangement the line that sounds is followed; in the other views, the bar.
//
//   useFollowLit(bodyRef, view)      bodyRef: the element the views are drawn in; view: which of them is open

import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { useAnalysisClock } from './clock';

/** After a scroll by hand, the view is not pulled back for this long. */
const HOLD_MS = 2500;
/** A change of place further than this is a jump (a tap, a seek), followed at once. */
const JUMP_SECONDS = 1;
/** A view just opened takes its place in a few steps: what sounds is kept in sight until it has stood still for this long. */
const SETTLED_MS = 300;
/** What the views light as what sounds: a line, a bar. */
const LIT = '.chords-line.lnow, .an-gbar.now, .ls-barbg.now, .an-irb.now, .an-bbar.now, .an-smeasure.now, .ar-row.now';
/** Room kept free above the player for its "to top" button, and below the top edge. */
const ROOM_BELOW = 56, ROOM_ABOVE = 12;

/** The element that scrolls the view: the nearest ancestor that scrolls up and down, else the page. */
function scrollerOf(element: Element): Element {
    for (let e = element.parentElement; e; e = e.parentElement) {
        const y = getComputedStyle(e).overflowY;
        if ((y === 'auto' || y === 'scroll') && e.scrollHeight > e.clientHeight) return e;
    }
    return document.scrollingElement ?? document.documentElement;
}

/** The part of the screen free to read, top and bottom, in the viewport's pixels. */
function freeBand(scroller: Element): { top: number; bottom: number } {
    const page = scroller === document.scrollingElement;
    const box = page ? { top: 0, bottom: window.innerHeight } : scroller.getBoundingClientRect();
    let bottom = box.bottom;
    // the player stands at the bottom of the page over what scrolls
    const bar = document.querySelector('.pl-bar');
    if (bar) {
        const r = bar.getBoundingClientRect();
        if (r.height && r.top < bottom && r.bottom > box.top) bottom = Math.min(bottom, r.top);
    }
    // and what the page keeps at its top (True: the views to choose from)
    const above = document.querySelector('[data-stays-above]')?.getBoundingClientRect();
    return { top: Math.max(box.top, above && above.top <= box.top + 1 ? above.bottom : box.top) + ROOM_ABOVE, bottom: bottom - ROOM_BELOW };
}

export function useFollowLit(body: RefObject<HTMLElement | null>, view: string): void {
    const followed = useRef<Element | null>(null);
    const holdUntil = useRef(0);
    const last = useRef(0);
    const played = useRef(false);
    // what sounds is to be found at once: play has begun, or another view is open; since when it stands in sight
    const seek = useRef<{ since: number | null } | null>(null);
    useEffect(() => { seek.current = { since: null }; }, [view]);

    useEffect(() => {
        const hold = () => {
            holdUntil.current = performance.now() + HOLD_MS;
            seek.current = null;
        };
        const key = (event: KeyboardEvent) => { if (/^(Arrow|Page|Home|End|Space)/.test(event.code)) hold(); };
        window.addEventListener('wheel', hold, { passive: true });
        window.addEventListener('touchmove', hold, { passive: true });
        window.addEventListener('keydown', key);
        return () => {
            window.removeEventListener('wheel', hold);
            window.removeEventListener('touchmove', hold);
            window.removeEventListener('keydown', key);
        };
    }, []);

    const follow = useCallback((position: number, playing: boolean) => {
        const jumped = Math.abs(position - last.current) > JUMP_SECONDS;
        last.current = position;
        if (playing && !played.current) seek.current = { since: null };
        played.current = playing;
        // (the whole view is looked through only when the light has moved)
        const was = followed.current;
        const now = was?.isConnected && was.matches(LIT) ? was : body.current?.querySelector(LIT) ?? null;
        const seeking = playing ? seek.current : null;
        if (now === followed.current && !seeking) return;
        followed.current = now;
        if (!now || !(jumped || seeking || (playing && performance.now() > holdUntil.current))) return;
        const scroller = scrollerOf(now), band = freeBand(scroller), r = now.getBoundingClientRect();
        if (r.top >= band.top && r.bottom <= band.bottom) {
            if (seeking) {
                seeking.since ??= performance.now();
                if (performance.now() - seeking.since > SETTLED_MS) seek.current = null;
            }
            return;
        }
        const by = r.top - (band.top + (band.bottom - band.top) / 4);
        scroller.scrollBy({ top: by, behavior: jumped || seeking ? 'auto' : 'smooth' });
    }, [body]);
    useAnalysisClock(follow);
}
