// The chord sheet: the HTML of NodeHtml.asHtml (its lines, the chords flying over their words, the wrapping — made on
// purpose, at any width and any font) in a block of the sheet's styles (chords.css). Two
// fingers on it change the chords' size (data-chords, --chords-scale). A tap on a chord plays it (and, when asked,
// tells the caller which chord it was: the progression's search); a tap on a timed chord or word tells the player
// while it follows the music, and a timed chord's window offers "play from here" (time.ts).
// An analysis's sheet (`analysis`): a chord that has its place in the bars plays the notes of the analysis's chord
// sounding at that place (analysis/sheetChord.ts) — moved as the sheet is transposed, the full chord under simpler names
// — once the analysis is there; a chord without a place plays by its name.

import { useEffect, useMemo, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { NodeHtml, RepresentationSettings } from '../lib/representations';
import { analysisQuery } from '../data/analysis';
import { timelineChordAt } from '../analysis/sheetChord';
import { timelineOf } from '../analysis/timeline';
import { asWritten } from '../analysis/views/arrangement/wayOf';
import { forgetPlayedChord, playChord } from './sound';
import { SheetLight, followTime, playsFrom, seek, wordTimeAt } from './time';
import './chords.css';

export function ChordSheet({ sheet, settings, onChord, analysis }: {
    sheet: NodeHtml;
    settings: RepresentationSettings;
    /** a chord tapped: its index in the sheet */
    onChord?: (index: number) => void;
    /** the analysis the sheet is of (its id; its share link's token, when opened by one) */
    analysis?: { chordsId: string; share?: string | null };
}) {
    const queries = useQueryClient();
    const html = useMemo(() => sheet.asHtml(settings), [sheet, settings]);
    const box = useRef<HTMLDivElement>(null);
    const chordTap = useRef(onChord);
    chordTap.current = onChord;

    useEffect(() => {
        if (!box.current) return;
        const lit = new SheetLight(box.current);
        const stop = followTime(seconds => lit.set(seconds));
        return () => {
            stop();
            lit.set(null);
        };
    }, [html]);

    // the fingerings of a chord tapped here do not outlive the sheet (another view, other chords, another page)
    useEffect(() => forgetPlayedChord, []);

    /** The notes of the analysis's chord at the place of the sheet's chord `index`; null: it has no place, or the sheet is no analysis's. */
    const analysisNotes = (index: number): Promise<readonly number[]> | null => {
        const place = analysis ? sheet.getAllChords(settings)[index]?.place ?? null : null;
        if (!analysis || !place || place.fraction === null) return null;
        return queries.fetchQuery(analysisQuery(analysis.chordsId, analysis.share)).then(found => {
            const arrangement = found.content?.arrangement;
            const chord = arrangement ? timelineChordAt(timelineOf(arrangement, null, asWritten), place) : null;
            return (chord?.pitches ?? []).map(pitch => pitch + settings.transpose);
        });
    };

    const tap = (e: React.MouseEvent<HTMLDivElement>) => {
        const target = e.target as Element;
        const chord = target.closest('b.chord');
        if (chord) {
            const data = chord.getAttribute('chord-data') ?? '';
            const degree = chord.querySelector('.chord-degree')?.textContent ?? '';
            const name = (chord.textContent ?? '').slice(0, (chord.textContent ?? '').length - degree.length);
            const time = chord.getAttribute('data-time');
            const index = Number(chord.getAttribute('chord-index'));
            playChord(data, name, time !== null && playsFrom() ? Number(time) : null, analysisNotes(index));
            chordTap.current?.(index);
        }
        const word = chord ? null : wordTimeAt(target, e.clientX, e.clientY);
        const timed = target.closest('[data-time]');
        if (word !== null) seek(word);
        else if (timed && timed !== box.current) seek(Number(timed.getAttribute('data-time')));
    };

    return <div ref={box} className="sheet" data-chords onClick={tap} dangerouslySetInnerHTML={{ __html: html }} />;
}
