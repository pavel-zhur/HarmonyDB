// The songs worked out: the whole list, and when the latest was made.

import { useTranslation } from 'react-i18next';
import { SongList } from './SongList.tsx';
import { ago, useSongs } from './songs.ts';
import { language } from './words.ts';
import './pages.css';

export function SongsPage() {
    const { t } = useTranslation();
    const songs = useSongs();

    return (
        <main>
            <section className="songs">
                <header className="songs-head">
                    <h1>{t('songs')}</h1>
                    {Array.isArray(songs) && songs.length > 0 && (
                        <p className="songs-count">
                            {t('count', {
                                number: songs.length,
                                when: ago(new Date(Math.max(...songs.map(song => song.added.getTime()))), language),
                            })}
                        </p>
                    )}
                </header>
                {songs === 'failed' && <p className="songs-failed">{t('songsFailed')}</p>}
                {Array.isArray(songs) && <SongList songs={songs} />}
            </section>
        </main>
    );
}
