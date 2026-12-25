// The song's text with chords as plain text, under the sheet, opened by a press: to be copied. The chords stand in lines of
// their own, so its words are whole: a search engine finds the song by them, for in the sheet the chords are among the letters.

import { useMemo } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { SheetKey, chosen, type NodeHtml, type Way } from '../shelf.ts';
import type { Chords, Song } from '../songs.ts';
import { plainText } from './texts.ts';
import { settingsOf, type Shown } from './Tools.tsx';

interface Material { song: Song; chords: Chords; sheet: NodeHtml; shown: Shown; way: Way }

/** The key and the capo the text is written in: a way behind a capo has its own, below the one the page's key is moved by. */
export function heldIn({ chords, shown, way }: Pick<Material, 'chords' | 'shown' | 'way'>): { key: string | null; capo: number } {
    const { fingering } = chosen(chords.arrangement, way), own = fingering?.capo ?? 0, settings = settingsOf(shown);
    // (where the capo moves in the song the key is told as it sounds)
    const behind = fingering?.capoChanges.length ? settings : settings.with({ transpose: settings.transpose - own });
    return { key: chords.key && SheetKey.parse(chords.key).shown(behind).name, capo: shown.capo + own };
}

/** The text in the key and with the signs the page shows, the song's name and what is known of it above. */
export function plainOf({ song, chords, sheet, shown, way }: Material, t: TFunction): string {
    const settings = settingsOf(shown), { key, capo } = heldIn({ chords, shown, way });
    const about = [
        key && `${t('key')} ${key}`,
        capo > 0 && t('capoOn', { fret: capo }),
        chords.meter,
        chords.beatsPerMinute && t('factTempo', { number: Math.round(chords.beatsPerMinute) }),
    ];
    return plainText(sheet, settings, song.title, song.artists.join(', '), about.filter(Boolean).join(', '));
}

export function Plain({ song, chords, sheet, shown, way }: Material) {
    const { t } = useTranslation();
    const text = useMemo(() => plainOf({ song, chords, sheet, shown, way }, t), [song, chords, sheet, shown, way, t]);
    return (
        <details className="song-plain">
            <summary>{t('plain')}</summary>
            <pre tabIndex={0}>{text}</pre>
        </details>
    );
}
