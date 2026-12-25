// The page of an arrangement with the player: what sounds is told to it, a tap on a thing of it plays from there, and a chord
// tapped sounds with its own notes.

import { playChord } from '../../../chords/sound';
import { analysisPlayer, useAnalysisClock } from '../../clock';
import { onPaper } from '../../paper';

export function Following({ onTime }: { onTime: (position: number) => void }) {
    useAnalysisClock(onTime);
    return null;
}

export function pressed(thing: Element): void {
    if (onPaper()) return;
    const time = Number(thing.getAttribute('data-t')), data = thing.getAttribute('data-chord'), pitches = thing.getAttribute('data-pitches');
    if (data && pitches) playChord(data, thing.getAttribute('data-shown')!, time, Promise.resolve(pitches.split(' ').map(Number)));
    analysisPlayer.playFrom(time);
}
