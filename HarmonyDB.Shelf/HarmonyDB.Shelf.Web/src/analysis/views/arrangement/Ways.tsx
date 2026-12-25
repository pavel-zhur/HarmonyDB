// The ways an arrangement is read: which of its variants (as on the recording, simpler), and how its chords are taken — as
// they sound, or behind a capo.
//
//   const [way, setWay] = useState(asWritten);
//   <Ways arrangement={…} way={way} onWay={setWay} />    // the switches; nothing where there is nothing to choose
//   chosen(arrangement, way)                             // { variant, taken: the ways with a capo, fingering: the one chosen }

import { useTranslation } from 'react-i18next';
import { Seg } from '../../../kit/controls';
import type { Arrangement } from './read';

/** null: the first variant; the chords as they sound. */
export interface Way { variant: string | null; fingering: string | null }
export const asWritten: Way = { variant: null, fingering: null };

export function chosen(arrangement: Arrangement, way: Way) {
    const variant = arrangement.variants.find(one => one.id === way.variant) ?? arrangement.variants[0]!;
    // (a way to take the chords is offered where it has a capo: without one they are written as they sound)
    const taken = variant.fingerings.filter(one => one.capo || one.capoChanges.length);
    return { variant, taken, fingering: taken.find(one => one.id === way.fingering) ?? null };
}

export const hasWays = (arrangement: Arrangement): boolean => arrangement.variants.length > 1 || chosen(arrangement, asWritten).taken.length > 0;

export function Ways({ arrangement, way, onWay }: { arrangement: Arrangement; way: Way; onWay: (way: Way) => void }) {
    const { t } = useTranslation();
    const { variant, taken, fingering } = chosen(arrangement, way);
    if (!hasWays(arrangement)) return null;
    return (
        <div className="ar-tools">
            {arrangement.variants.length > 1 && <Seg value={variant.id} options={arrangement.variants.map(one => [one.id, one.name])}
                onChange={id => onWay({ ...way, variant: id === arrangement.variants[0]!.id ? null : id })} />}
            {taken.length > 0 && <Seg value={fingering?.id ?? ''} options={[['', t('analysis.page.asSounds')], ...taken.map((one): [string, string] => [one.id, one.capo ? `${one.name} · ${t('analysis.page.capo', { fret: one.capo })}` : one.name])]}
                onChange={id => onWay({ ...way, fingering: id || null })} />}
        </div>
    );
}
