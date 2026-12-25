// Whether all the song's fingerings are listed at the head of its view (Taken.tsx). They open above what is read: asked for
// at a chord, that chord stays where it is; asked for among the tools, the page goes to the list.
//
//   const { listed, list } = useListed(box, toViewsStart);
//   list(true)   list(false)   list(true, { shown: true })   // the last: from the tools

import { useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';

export type List = (all: boolean, how?: { shown: boolean }) => void;

export function useListed(box: RefObject<HTMLElement | null>, toViewsStart: () => void): { listed: boolean; list: List } {
    const [listed, setListed] = useState(false);
    const list: List = (all, { shown } = { shown: false }) => {
        const top = () => box.current!.lastElementChild!.getBoundingClientRect().top, was = top();
        flushSync(() => setListed(all));
        if (shown) toViewsStart();
        else scrollBy({ top: top() - was, behavior: 'instant' });
    };
    return { listed, list };
}
