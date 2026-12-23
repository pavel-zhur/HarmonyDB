// The text with chords, as the shelf draws it. What sounds is lit; a tap on a chord or a word plays from there.

import { memo, useEffect, useMemo, useRef, type MouseEvent } from 'react';
import type { NodeHtml, RepresentationSettings } from '../shelf.ts';
import { SheetLight, followTime, keepApart } from '../shelf.ts';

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

    useEffect(() => keepApart(box.current!), [html]);

    const tap = (event: MouseEvent<HTMLDivElement>) => {
        // (a line has its time too: a tap beside its words is none of theirs)
        const timed = (event.target as Element).closest('b.chord[data-time], span[data-time]:not(.chords-line)');
        if (timed) onPlay(Number(timed.getAttribute('data-time')));
    };
    return <div ref={box} className="sheet" onClick={tap} dangerouslySetInnerHTML={{ __html: html }} />;
});
