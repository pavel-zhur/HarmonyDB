// A list of songs worked out: each with its artist's picture, its name, its artists and its day.

import { Link } from 'react-router';
import { Portrait } from './Portrait.tsx';
import { artistAddress, songAddress } from './places.ts';
import { day, type Song } from './songs.ts';
import { language } from './words.ts';

export function SongList({ songs }: { songs: Song[] }) {
    return (
        <ul className="song-list">
            {songs.map(song => (
                <li key={song.id}>
                    <Portrait name={song.artists[0] ?? song.title} />
                    <Link className="song-list-title" to={songAddress(song.id)}>{song.title}</Link>
                    <span className="song-list-artist">
                        {song.artists.map((artist, index) => (
                            <span key={artist}>
                                {index > 0 && ', '}
                                <Link to={artistAddress(artist)}>{artist}</Link>
                            </span>
                        ))}
                    </span>
                    <time dateTime={song.added.toISOString()}>{day(song.added, language)}</time>
                </li>
            ))}
        </ul>
    );
}
