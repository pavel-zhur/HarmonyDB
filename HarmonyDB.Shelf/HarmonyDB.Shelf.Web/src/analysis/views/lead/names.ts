// How the lead sheet names its chords and keys: as the chord sheet names them now (the person's transposition, ♭ or ♯),
// its accidentals then written as music signs; and a chord's degree as the sheet shows it. The one place where the
// sheet's names are formed.

import { useMemo } from 'react';
import { chordData, chordName, keyName, useChordsView } from '../../../chords/view';
import type { RepresentationSettings } from '../../../lib/representations';
import type { Names } from './music';
import { shownDegree, withSigns } from './spelling';

export function namesIn(view: RepresentationSettings): Names {
    return {
        chord: name => withSigns(chordName(name, view)),
        data: name => chordData(name, view),
        degree: degree => shownDegree(degree, view),
        key: key => keyName({ tonic: key.replace(/m$/, ''), isMinor: key.endsWith('m') }, view),
        transposed: view.transpose !== 0,
    };
}

export function useNames(): Names {
    const view = useChordsView();
    return useMemo(() => namesIn(view), [view]);
}
