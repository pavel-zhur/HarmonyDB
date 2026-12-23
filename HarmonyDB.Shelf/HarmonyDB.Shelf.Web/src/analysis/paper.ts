// A page drawn for paper — to be printed, or saved as a picture — says so on its root (data-paper): the views are then drawn
// as wide as paper is, whole, and nothing in them is lit.
//
//   onPaper()      whether it is now
//   useOnPaper()   the same, for React

import { useSyncExternalStore } from 'react';

export const onPaper = () => document.documentElement.dataset.paper !== undefined;

export function useOnPaper(): boolean {
    return useSyncExternalStore(listener => {
        const watch = new MutationObserver(listener);
        watch.observe(document.documentElement, { attributeFilter: ['data-paper'] });
        return () => watch.disconnect();
    }, onPaper);
}
