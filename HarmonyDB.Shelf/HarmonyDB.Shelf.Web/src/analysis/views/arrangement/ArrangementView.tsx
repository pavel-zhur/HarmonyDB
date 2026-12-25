// An arrangement as a view of an analysis: its page, with the player, and the ways to read it.

import { useState } from 'react';
import { ArrangementPage } from './ArrangementPage';
import type { Arrangement } from './read';
import { Following, pressed } from './sounding';
import { asWritten, type Way } from './wayOf';
import { Ways } from './Ways';

/** `way`: how it is read, where the page itself has it chosen; none: it is chosen here. */
export function ArrangementView({ arrangement, zoom, way: given }: { arrangement: Arrangement; zoom: number; way?: Way }) {
    const [own, setOwn] = useState(asWritten);
    return (
        <>
            {!given && <Ways arrangement={arrangement} way={own} onWay={setOwn} />}
            <ArrangementPage arrangement={arrangement} zoom={zoom} way={given ?? own} onPress={pressed} Following={Following} />
        </>
    );
}
