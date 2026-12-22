// An artist's page: the name, the picture, and the songs of theirs that are worked out.

import { useEffect } from 'react';
import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Portrait } from './Portrait.tsx';
import { SongList } from './SongList.tsx';
import { songsAddress } from './places.ts';
import { slug } from './slugs.ts';
import { useSongs } from './songs.ts';
import './pages.css';

export function ArtistPage() {
    const { t } = useTranslation();
    const { artist = '' } = useParams();
    const songs = useSongs();
    const theirs = Array.isArray(songs) ? songs.filter(song => song.artists.some(one => slug(one) === artist)) : [];
    const name = theirs[0]?.artists.find(one => slug(one) === artist);

    useEffect(() => {
        if (name) document.title = `${name} | ${t('title')}`;
    }, [name, t]);

    if (songs === 'failed') return <main><p className="page-said">{t('songsFailed')}</p></main>;
    if (!songs) return <main />;

    return (
        <main>
            <header className="page-head">
                <Link className="page-back" to={songsAddress}>{t('allSongs')}</Link>
                {name && (
                    <div className="page-artist">
                        <Portrait name={name} big />
                        <h1>{name}</h1>
                    </div>
                )}
            </header>
            {name ? <SongList songs={theirs} /> : <p className="page-said">{t('noArtist')}</p>}
        </main>
    );
}
