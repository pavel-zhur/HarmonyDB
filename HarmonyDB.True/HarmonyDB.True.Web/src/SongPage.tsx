// A song's page: its name, its artists, what is known of it, and its chord sheet as the shelf draws it.

import { useEffect, useMemo } from 'react';
import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Portrait } from './Portrait.tsx';
import { artistAddress, songsAddress } from './places.ts';
import { RepresentationSettings, sheetFromApi } from './shelf.ts';
import { countVisit, day, useChords, useSongs } from './songs.ts';
import { language } from './words.ts';
import './pages.css';

// the lyrics in the page's own face (the chords fly over their words at any width), with the chords' degrees
const settings = new RepresentationSettings({ isVariableWidth: true }, { showDegrees: true, chordSuperscripts: true });

export function SongPage() {
    const { t } = useTranslation();
    const { songId = '' } = useParams();
    const songs = useSongs();
    const chords = useChords(songId);
    const song = Array.isArray(songs) ? songs.find(one => one.id === songId) : undefined;
    const html = useMemo(
        () => (chords && chords !== 'failed' && chords.sheet ? sheetFromApi(chords.sheet).asHtml(settings) : null),
        [chords],
    );

    useEffect(() => {
        if (song) document.title = `${song.title}, ${song.artists.join(', ')} | ${t('title')}`;
    }, [song, t]);

    useEffect(() => {
        if (song) countVisit(song.id);
    }, [song]);

    if (songs === 'failed' || chords === 'failed') return <main><p className="page-said">{t('songsFailed')}</p></main>;
    if (!songs || chords === undefined) return <main />;
    if (!song) {
        return (
            <main>
                <p className="page-said">{t('noSong')}</p>
                <p><Link className="page-back" to={songsAddress}>{t('allSongs')}</Link></p>
            </main>
        );
    }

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
