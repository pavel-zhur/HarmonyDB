// A list of songs worked out: each with its artist's picture, its name, its artists and its day. A row
// leads to its song wherever it is pressed (true.css, .row).

import { Link } from 'react-router';
import { Portrait } from './Portrait.tsx';
import { songAddress } from './places.ts';
import { day, type Song } from './songs.ts';
import { language } from './words.ts';

export function SongList({ songs }: { songs: Song[] }) {
    return (
        <ul className="song-list">
            {songs.map(song => (
                <li key={song.id} className="row">
                    <Portrait name={song.artists[0] ?? song.title} />
                    <Link className="song-list-title row-link" to={songAddress(song)}>{song.title}</Link>
                    <span className="song-list-artist">{song.artists.join(', ')}</span>
                    <time dateTime={song.added}>{day(song.added, language)}</time>
                </li>
            ))}
        </ul>
    );
}
