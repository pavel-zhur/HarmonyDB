// The song's text with chords as plain text, under the sheet, opened by a press: to be copied. The chords stand in lines of
// their own, so its words are whole: a search engine finds the song by them, for in the sheet the chords are among the letters.

import { useMemo } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { SheetKey, type NodeHtml } from '../shelf.ts';
import type { Chords, Song } from '../songs.ts';
import { plainText } from './texts.ts';
import { settingsOf, type Shown } from './Tools.tsx';

interface Material { song: Song; chords: Chords; sheet: NodeHtml; shown: Shown }

/** The text in the key and with the signs the page shows, the song's name and what is known of it above. */
export function plainOf({ song, chords, sheet, shown }: Material, t: TFunction): string {
    const settings = settingsOf(shown);
    const about = [
        chords.key && `${t('key')} ${SheetKey.parse(chords.key).shown(settings).name}`,
        shown.capo > 0 && t('capoOn', { fret: shown.capo }),
        chords.meter,
        chords.beatsPerMinute && t('factTempo', { number: Math.round(chords.beatsPerMinute) }),
    ];
    return plainText(sheet, settings, song.title, song.artists.join(', '), about.filter(Boolean).join(', '));
}

export function Plain({ song, chords, sheet, shown }: Material) {
    const { t } = useTranslation();
    const text = useMemo(() => plainOf({ song, chords, sheet, shown }, t), [song, chords, sheet, shown, t]);
    return (
        <details className="song-plain">
            <summary>{t('plain')}</summary>
            <pre tabIndex={0}>{text}</pre>
        </details>
    );
}
