// The capo of a song's page: one, chosen by the key or as a way of the arrangement (the shelf's wayOf.ts). On a fret a way of
// the variant read has, it is that way, with its fingerings; on another the chords are only moved.
//
//   const { capo, elsewhere, setCapo, takeWay } = capoOf(arrangement, [way, setWay], [asked, setAsked]);
//       capo        the fret it is on; elsewhere: the same where no way of the arrangement has it, else 0
//   setCapo(3)        // by the key
//   takeWay(next)     // a way chosen; of another variant: with the capo where it is

import { behindCapo, chosen, type Way } from '../shelf.ts';
import type { Chords } from '../songs.ts';

export function capoOf(arrangement: Chords['arrangement'], [way, setWay]: [Way, (way: Way) => void], [asked, setAsked]: [number, (fret: number) => void]) {
    // (a way chosen is in the address, which follows a moment later: while there is one, what was asked for by the key is not heard)
    const { fingering } = chosen(arrangement, way), elsewhere = fingering ? 0 : asked, capo = fingering?.capo ?? asked;
    const put = (variant: string | null, fret: number) => {
        const there = behindCapo(arrangement, { variant, fingering: null }, fret);
        setWay(there ?? { variant, fingering: null });
        if (!there) setAsked(fret);
    };
    const takeWay = (next: Way) => {
        if (next.variant !== way.variant && !chosen(arrangement, next).fingering) put(next.variant, capo);
        else {
            setWay(next);
            setAsked(0);
        }
    };
    return { capo, elsewhere, setCapo: (fret: number) => put(way.variant, fret), takeWay };
}
