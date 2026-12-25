// The button "Easier" among the tools above an arrangement: its variants and the ways to take its chords, the shelf's
// switches, inside; and whether all the fingerings are listed over the view, on the
// guitar or the piano.

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { analysisQuery } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/data/analysis';
import { chosen, type Way } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/arrangement/wayOf';
import { Ways } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/arrangement/Ways';
import { Seg } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/kit/controls';
import { Popover } from '../shelf.ts';
import type { List } from './listed.ts';
import type { Instrument } from './shapes.ts';
import { Sign } from './signs.tsx';

export function Easier({ chordsId, way, onWay, elsewhere, listed, onList, instrument, onInstrument, label, listLabel, instruments }: {
    chordsId: string; way: Way; onWay: (way: Way) => void; /** the fret of a capo no way has; 0: none */ elsewhere: number; listed: boolean; onList: List; instrument: Instrument; onInstrument: (instrument: Instrument) => void;
    label: string; listLabel: string; instruments: [Instrument, string][];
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
                    <Ways arrangement={arrangement} way={way} onWay={onWay} elsewhere={elsewhere > 0} />
                    <label className="list-all"><input type="checkbox" checked={listed} onChange={() => onList(!listed, { shown: !listed })} />{listLabel}</label>
                    {listed && <Seg value={instrument} options={instruments} onChange={onInstrument} />}
                </div>
            </Popover>
        </>
    );
}
