// How the lead sheet names its chords and keys: as the chord sheet names them now (the person's transposition, ♭ or ♯),
// its accidentals then written as music signs; and a chord's degree as the sheet shows it. The one place where the
// sheet's names are formed.

import { useMemo } from 'react';
import { chordData, useChordsView } from '../../../chords/view';
import { shownKey, useChordText } from '../../marks';
import type { Names } from './music';
import { shownDegree, withSigns } from './spelling';

export function useNames(): Names {
    const view = useChordsView();
    const chordText = useChordText();
    return useMemo(() => ({
        chord: (name: string) => withSigns(chordText(name)),
        data: (name: string) => chordData(name, view),
        degree: (degree: string | null) => shownDegree(degree, view),
        key: (key: string) => shownKey(key, view),
        transposed: view.transpose !== 0,
    }), [view, chordText]);
}
