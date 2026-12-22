// A song's page: its name, its artists, what is known of it, and its chord sheet as the shelf draws it.

import { useEffect, useMemo } from 'react';
import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Portrait } from './Portrait.tsx';
import { useHead } from './head.ts';
import { artistAddress, songsAddress } from './places.ts';
import { RepresentationSettings, sheetFromApi } from './shelf.ts';
import { slug } from './slugs.ts';
import { countVisit, day, useChords, useSongs, type Song } from './songs.ts';
import { language } from './words.ts';
import './pages.css';

// the lyrics in the page's own face (the chords fly over their words at any width), with the chords' degrees
const settings = new RepresentationSettings({ isVariableWidth: true }, { showDegrees: true, chordSuperscripts: true });

export function SongPage() {
    const { t } = useTranslation();
    const { artist, song: name } = useParams();
    const songs = useSongs();

    const song = Array.isArray(songs) ? songs.find(one => one.slug === name && slug(one.artists[0] ?? '') === artist) : undefined;
    const named = song && { song: song.title, artist: song.artists.join(', ') };
    useHead(named ? t('songHead', named) : t('noSong'), { description: named && t('songSays', named), missing: !song });

    if (songs === 'failed') return <main><p className="page-said">{t('songsFailed')}</p></main>;
    if (!songs) return <main />;
    if (!song) {
        return (
            <main>
                <p className="page-said">{t('noSong')}</p>
                <p><Link className="page-back" to={songsAddress}>{t('allSongs')}</Link></p>
            </main>
        );
    }
    return <Found song={song} />;
}

function Found({ song }: { song: Song }) {
    const { t } = useTranslation();
    const chords = useChords(song.id);
    const html = useMemo(
        () => (chords && chords !== 'failed' && chords.sheet ? sheetFromApi(chords.sheet).asHtml(settings) : null),
        [chords],
    );

    useEffect(() => {
        countVisit(song.id);
    }, [song]);

    if (chords === 'failed') return <main><p className="page-said">{t('songsFailed')}</p></main>;
    if (chords === undefined) return <main />;

    const facts = chords && [
        chords.key && t('factKey', { key: chords.key }),
        chords.meter,
        chords.beatsPerMinute && t('factTempo', { number: Math.round(chords.beatsPerMinute) }),
    ].filter(Boolean).join(', ');

    return (
        <main>
            <header className="page-head">
                <Link className="page-back" to={songsAddress}>{t('allSongs')}</Link>
                <h1>{song.title}</h1>
                <p className="page-artists">
                    {song.artists.map(artist => (
                        <Link key={artist} to={artistAddress(artist)}>
                            <Portrait name={artist} />
                            {artist}
                        </Link>
                    ))}
                </p>
                <p className="page-facts">
                    {facts && <span>{facts}</span>}
                    <span>{t('workedOut', { when: day(song.added, language) })}</span>
                </p>
            </header>

            <section className="page-sheet">
                {html
                    ? <div className="sheet" dangerouslySetInnerHTML={{ __html: html }} />
                    : <p className="page-said">{t('noSheet')}</p>}
            </section>
        </main>
    );
}
