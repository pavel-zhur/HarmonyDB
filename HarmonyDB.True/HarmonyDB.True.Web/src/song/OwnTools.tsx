// What the open view has of its own among the tools: the lead sheet, its chords written as notes; the score, its parts.
// Each is there where there is something to choose.

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { analysisQuery } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/data/analysis';
import { scorePartNames, togglePart, usePartName } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/partNames';
import { useAnalysisPiece } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/useAnalysisPiece';
import type { Writing } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/lead/layout';
import type { Way } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/arrangement/wayOf';
import { useChordsView } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/chords/view';
import { MenuItem, Popover } from '../shelf.ts';
import { Sign } from './signs.tsx';

export function WritingTool({ chordsId, way, writing, onWriting, label }: { chordsId: string; way: Way; writing: Writing; onWriting: (writing: Writing) => void; label: string }) {
    const { piece } = useAnalysisPiece(chordsId, null, way), { transpose } = useChordsView();
    // (the written notes are in the key the chords are given in)
    if (transpose !== 0 || !piece?.chords.some(chord => chord.writtenNotes?.length)) return null;
    const notes = writing === 'notes';
    return (
        <button type="button" className={notes ? 'tool on' : 'tool'} aria-pressed={notes} aria-label={label} title={label}
            onClick={() => onWriting(notes ? 'slashes' : 'notes')}><Sign of="notes" /><span className="named">{label}</span></button>
    );
}

export function PartsTool({ chordsId, hidden, onHidden, label }: { chordsId: string; hidden: ReadonlySet<number>; onHidden: (hidden: ReadonlySet<number>) => void; label: string }) {
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const partName = usePartName();
    const xml = useQuery(analysisQuery(chordsId)).data?.content?.score?.musicXml;
    const names = useMemo(() => (xml ? scorePartNames(xml, partName) : []), [xml, partName]);
    if (names.length < 2) return null;
    return (
        <>
            <button type="button" className={anchor || hidden.size ? 'tool on' : 'tool'} aria-expanded={!!anchor} aria-label={label} title={label}
                onClick={event => setAnchor(anchor ? null : event.currentTarget)}><Sign of="parts" /><span className="named">{label}</span></button>
            <Popover anchor={anchor} onClose={() => setAnchor(null)} width={280} label={label}>
                {names.map((name, i) => <MenuItem key={i} check on={!hidden.has(i)} onClick={() => onHidden(togglePart(hidden, i, names.length))}>{name}</MenuItem>)}
            </Popover>
        </>
    );
}
