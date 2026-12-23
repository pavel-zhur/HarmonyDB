// The songs worked out: the whole list, in the order the reader picks (it is in the address): the most opened, those in
// the reader's language first; by artist; by language, the reader's first.

import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useHead } from './head.ts';
import { artistAddress, songsAddress } from './places.ts';
import { SongList } from './SongList.tsx';
import { ago, mineFirst, useSongs, type Song } from './songs.ts';
import { language } from './words.ts';
import './pages.css';

const orders = ['popular', 'artist', 'language'] as const;
type Order = typeof orders[number];

const inOrder = new Intl.Collator(language, { numeric: true });
const languageNames = new Intl.DisplayNames(language, { type: 'language' });

/** The songs in parts by a key, the parts in the keys' order (`last`, the part without one, at the end). */
function parts(songs: Song[], keyOf: (song: Song) => string | null, compare: (one: string, other: string) => number): [string | null, Song[]][] {
    const found = new Map<string | null, Song[]>();
    for (const song of songs) {
        const key = keyOf(song);
        found.set(key, [...(found.get(key) ?? []), song]);
    }
    return [...found].sort(([one], [other]) => (one === null ? 1 : other === null ? -1 : compare(one, other)));
}

function inParts(songs: Song[], order: Order): [string | null, Song[]][] {
    if (order === 'popular') return [[null, mineFirst(songs, language)]];
    if (order === 'artist') {
        const byTitle = [...songs].sort((one, other) => inOrder.compare(one.title, other.title));
        return parts(byTitle, song => song.artists[0] ?? null, inOrder.compare);
    }
    return parts(songs, song => song.language, (one, other) =>
        Number(other === language) - Number(one === language) || inOrder.compare(languageNames.of(one) ?? one, languageNames.of(other) ?? other));
}

export function SongsPage() {
    const { t } = useTranslation();
    const songs = useSongs();
    const [parameters] = useSearchParams();
    const order = orders.find(one => one === parameters.get('by')) ?? 'popular';
    useHead(t('songs'));

    return (
        <main>
            <section className="songs">
                <header className="songs-head">
                    <h1>{t('songs')}</h1>
                    {Array.isArray(songs) && songs.length > 0 && (
                        <p className="songs-count" suppressHydrationWarning>
                            {t('count', {
                                number: songs.length,
                                when: ago(songs.map(song => song.added).sort().at(-1)!, language),
                            })}
                        </p>
                    )}
                </header>
                <nav className="songs-orders" aria-label={t('order')}>
                    {orders.map(one => (
                        <Link key={one} to={one === 'popular' ? songsAddress : `${songsAddress}?by=${one}`} replace preventScrollReset aria-current={one === order ? 'true' : undefined}>
                            {t(`order_${one}`)}
                        </Link>
                    ))}
                </nav>
                {songs === 'failed' && <p className="songs-failed">{t('songsFailed')}</p>}
                {Array.isArray(songs) && inParts(songs, order).map(([key, some]) => (
                    <section className="songs-part" key={key ?? ''}>
                        {order !== 'popular' && (
                            <h2>{key === null ? t('order_none') : order === 'language' ? languageNames.of(key) : <Link to={artistAddress(key)}>{key}</Link>} <i>{some.length}</i></h2>
                        )}
                        <SongList songs={some} />
                    </section>
                ))}
            </section>
        </main>
    );
}
