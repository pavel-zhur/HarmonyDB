// The ways an arrangement is read: which of its variants (as on the recording, simpler), and how its chords are taken — as
// they sound, or behind a capo.
//
//   const [way, setWay] = useState(asWritten);
//   <Ways arrangement={…} way={way} onWay={setWay} />    // the switches; nothing where there is nothing to choose
//       elsewhere   the page has its capo on a fret none of these ways has: none of them is on

import { useTranslation } from 'react-i18next';
import { Seg } from '../../../kit/controls';
import type { Arrangement } from './read';
import { chosen, hasWays, type Way } from './wayOf';

export function Ways({ arrangement, way, onWay, elsewhere = false }: { arrangement: Arrangement; way: Way; onWay: (way: Way) => void; elsewhere?: boolean }) {
    const { t } = useTranslation();
    const { variant, taken, fingering } = chosen(arrangement, way);
    if (!hasWays(arrangement)) return null;
    return (
        <div className="ar-tools">
            {arrangement.variants.length > 1 && <Seg value={variant.id} options={arrangement.variants.map(one => [one.id, one.name])}
                onChange={id => onWay({ ...way, variant: id === arrangement.variants[0]!.id ? null : id })} />}
            {taken.length > 0 && <Seg value={elsewhere ? null : fingering?.id ?? ''} options={[['', t('analysis.page.asSounds')], ...taken.map((one): [string, string] => [one.id, one.capo ? `${one.name} · ${t('analysis.page.capo', { fret: one.capo })}` : one.name])]}
                onChange={id => onWay({ ...way, fingering: id || null })} />}
        </div>
    );
}
