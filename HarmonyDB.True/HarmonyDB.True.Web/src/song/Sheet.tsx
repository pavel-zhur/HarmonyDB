// The text with chords, as the shelf draws it. What sounds is lit; a tap on a chord or a word plays from there.

import { memo, useEffect, useMemo, useRef, type MouseEvent } from 'react';
import type { NodeHtml, RepresentationSettings } from '../shelf.ts';
import { SheetLight, followTime, wordTimeAt } from '../shelf.ts';

export const Sheet = memo(function Sheet({ sheet, settings, onPlay }: { sheet: NodeHtml; settings: RepresentationSettings; onPlay: (seconds: number) => void }) {
    const html = useMemo(() => sheet.asHtml(settings), [sheet, settings]);
    const box = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const light = new SheetLight(box.current!);
        const stop = followTime(seconds => light.set(seconds));
        return () => {
            stop();
            light.set(null);
        };
    }, [html]);

    const tap = (event: MouseEvent<HTMLDivElement>) => {
        // (a line has its time too: a tap beside its words is none of theirs)
        const target = event.target as Element;
        const timed = target.closest('b.chord[data-time], span[data-time]:not(.chords-line)');
        const time = timed ? Number(timed.getAttribute('data-time')) : wordTimeAt(target, event.clientX, event.clientY);
        if (time !== null) onPlay(time);
    };
    return <div ref={box} className="sheet" onClick={tap} dangerouslySetInnerHTML={{ __html: html }} />;
});
