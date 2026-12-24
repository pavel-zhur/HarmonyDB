// The songs worked out: the whole list, in the order the reader picks (it is in the address): the most opened, those in
// the reader's language first; the newest first; by artist; by language, the reader's first. What is looked for is
// in the address too: a song opened from what is found leads back to it.

import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useHead } from './head.ts';
import { artistAddress, requestsAddress, songsAddress } from './places.ts';
import { SongList } from './SongList.tsx';
import { slug } from './slugs.ts';
import { ago, mineFirst, useSongs, type Song } from './songs.ts';
import { language } from './words.ts';
import './pages.css';

const orders = ['popular', 'new', 'artist', 'language'] as const;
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
    if (order === 'new') return [[null, [...songs].sort((one, other) => Date.parse(other.added) - Date.parse(one.added))]];
    if (order === 'artist') {
        const byTitle = [...songs].sort((one, other) => inOrder.compare(one.title, other.title));
        return parts(byTitle, song => song.artists[0] ?? null, inOrder.compare);
    }
    return parts(songs, song => song.language, (one, other) =>
        Number(other === language) - Number(one === language) || inOrder.compare(languageNames.of(one) ?? one, languageNames.of(other) ?? other));
}

const inOneWord = (name: string) => name.replaceAll('-', '');

/** The songs whose name and artists have every word looked for, or all of it as one word ("пммл" is «П.М.М.Л.»); written as in addresses: "zemfira" is Земфира. */
function found(songs: Song[], wanted: string): Song[] {
    const asked = slug(wanted), words = asked.split('-');
    return songs.filter(song => {
        const name = slug([song.title, ...song.artists].join(' '));
        return words.every(word => name.includes(word)) || inOneWord(name).includes(inOneWord(asked));
    });
}

function Search({ wanted, onWanted }: { wanted: string; onWanted: (wanted: string) => void }) {
    const { t } = useTranslation();
    const field = useRef<HTMLInputElement>(null);
    // (the address may change without the field: the way back, a link to the whole list)
    useEffect(() => {
        if (document.activeElement !== field.current) field.current!.value = wanted;
    }, [wanted]);
    return (
        <form className="songs-search" role="search" onSubmit={event => {
            event.preventDefault();
            // the phone's keyboard leaves what is found in sight
            field.current!.blur();
        }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5l5 5" /></svg>
            <input ref={field} type="search" enterKeyHint="search" autoComplete="off" defaultValue={wanted} placeholder={t('search')} aria-label={t('search')}
                onChange={event => onWanted(event.target.value)} />
        </form>
    );
}

export function SongsPage() {
    const { t } = useTranslation();
    const songs = useSongs();
    const [parameters, setParameters] = useSearchParams();
    const order = orders.find(one => one === parameters.get('by')) ?? 'popular';
    const wanted = parameters.get('q') ?? '';
    const seen = Array.isArray(songs) ? found(songs, wanted) : [];
    useHead(t('songs'), { description: t('songsSay') });

    const addressOf = (order: Order, wanted: string) => new URLSearchParams({ ...order !== 'popular' && { by: order }, ...wanted && { q: wanted } });
    const look = (wanted: string) => setParameters(addressOf(order, wanted), { replace: true, preventScrollReset: true });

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
                <Search wanted={wanted} onWanted={look} />
                <nav className="songs-orders" aria-label={t('order')}>
                    {orders.map(one => (
                        <Link key={one} to={{ pathname: songsAddress, search: addressOf(one, wanted).toString() }} replace preventScrollReset aria-current={one === order ? 'true' : undefined}>
                            {t(`order_${one}`)}
                        </Link>
                    ))}
                </nav>
                {songs === 'failed' && <p className="songs-failed">{t('songsFailed')}</p>}
                {Array.isArray(songs) && wanted && !seen.length && <p className="songs-none">{t('notFound')} <Link to={requestsAddress}>{t('menuAsk')}</Link></p>}
                {seen.length > 0 && inParts(seen, order).map(([key, some]) => (
                    <section className="songs-part" key={key ?? ''}>
                        {(order === 'artist' || order === 'language') && (
                            <h2>{key === null ? t('order_none') : order === 'language' ? languageNames.of(key) : <Link to={artistAddress(key)}>{key}</Link>} <i>{some.length}</i></h2>
                        )}
                        <SongList songs={some} />
                    </section>
                ))}
            </section>
        </main>
    );
}
