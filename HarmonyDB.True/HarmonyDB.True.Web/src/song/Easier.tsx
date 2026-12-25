// The button "Easier" among the tools above an arrangement: its variants and the ways to take its chords, the shelf's
// switches, inside; and whether all the fingerings are listed over the view.

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { analysisQuery } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/data/analysis';
import { chosen, type Way } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/arrangement/wayOf';
import { Ways } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/arrangement/Ways';
import { Popover } from '../shelf.ts';
import type { List } from './listed.ts';
import { Sign } from './signs.tsx';

export function Easier({ chordsId, way, onWay, listed, onList, label, listLabel }: {
    chordsId: string; way: Way; onWay: (way: Way) => void; listed: boolean; onList: List; label: string; listLabel: string;
}) {
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const arrangement = useQuery(analysisQuery(chordsId)).data?.content?.arrangement;
    if (!arrangement) return null;
    const { variant, fingering } = chosen(arrangement, way), changed = variant !== arrangement.variants[0] || fingering !== null;
    return (
        <>
            <button type="button" className={anchor || changed ? 'tool easier on' : 'tool easier'} aria-expanded={!!anchor} aria-label={label} title={label}
                onClick={event => setAnchor(anchor ? null : event.currentTarget)}><Sign of="easier" /><span className="named">{label}</span></button>
            <Popover anchor={anchor} onClose={() => setAnchor(null)} width={320} label={label}>
                <div className="easier-ways">
                    <Ways arrangement={arrangement} way={way} onWay={onWay} />
                    <label className="list-all"><input type="checkbox" checked={listed} onChange={() => onList(!listed, { shown: !listed })} />{listLabel}</label>
                </div>
            </Popover>
        </>
    );
}
