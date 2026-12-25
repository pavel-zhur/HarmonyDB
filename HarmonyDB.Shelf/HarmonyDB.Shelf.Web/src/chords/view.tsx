// How the open chords are shown now — their key (transposition), ♭ or ♯, simpler chords, degrees, small signs — for
// the other views of the same chords (an analysis's time line, grid, lead sheet…) to name the chords as the sheet does.
//
//   const view = useChordsView();                    // inside the chords' area (ChordsView provides it)
//   chordName('C#7/E#', view)                        // "D7/F#" with +1 and ♯: the name as the sheet would write it
//   chordNameHtml('Cm7b5', view)                     // the same as the sheet draws it: "Cm<sub>7</sub><sup>b5</sup>"
//   chordData('Cm7b5', view)                         // its data, for its sound and its fingerings
//   keyName({ tonic: 'F#', isMinor: true }, view)    // a key named as the chords are: "Gm" with +1 and ♭

import { createContext, useContext } from 'react';
import { RepresentationSettings } from '../lib/representations';

export * from './names';

const ChordsViewContext = createContext<RepresentationSettings>(new RepresentationSettings());

export const ChordsViewProvider = ChordsViewContext.Provider;

export function useChordsView(): RepresentationSettings {
    return useContext(ChordsViewContext);
}
