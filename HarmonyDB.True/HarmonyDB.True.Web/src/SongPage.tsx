// A song's page: its name, its artists, what is known of it; its views — the arrangement, which comes with the page, and
// the others, which the browser draws —, and its player, whose bar stands from the first moment. What works only in a
// browser (song/work.tsx) is loaded after the page is shown; a tap made before it is there is kept for it.

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Portrait } from './Portrait.tsx';
import { drawnColumns } from './answers.ts';
import { capoOf } from './song/capo.ts';
import { useHead } from './head.ts';
import { artistAddress, songPictureAddress, songsAddress } from './places.ts';
import { ArrangementPage, ChordsViewProvider, PlayerShell, Ring, WaitBox, sheetOf } from './shelf.ts';
import { slug } from './slugs.ts';
import { countVisit, day, useChords, useSongs, type Chords, type Song } from './songs.ts';
import { language } from './words.ts';
import { Sign } from './song/signs.tsx';
import { PaperName } from './song/PaperName.tsx';
import { Plain } from './song/Plain.tsx';
import { useStuck } from './song/stuck.ts';
import { Tools } from './song/Tools.tsx';
import { asRecorded, settingsOf, type Shown } from './song/shown.ts';
import { offeredIn, seenIn, withSeen, type View } from './song/views.ts';
import { useListed } from './song/listed.ts';
import type { Instrument } from './song/shapes.ts';
import { useAsked } from './song/way.ts';
import { useZoom } from './song/zoom.ts';
import type { Writing } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/lead/layout';
import type * as Work from './song/work.tsx';
import './pages.css';
import './song/song.css';

/** What is kept in this browser: not the key and the capo, which are a song's own. */
interface Choice { view?: View; instrument?: Instrument; writing?: Writing; shown?: Pick<Shown, 'alteration' | 'simple' | 'degrees'> }
const keptChoice = (): Choice => JSON.parse(localStorage.getItem('song') ?? '{}') as Choice;
const keepChoice = (choice: Choice) => localStorage.setItem('song', JSON.stringify({ ...keptChoice(), ...choice }));

export function SongPage() {
    const { artist, song: name } = useParams();
    const songs = useSongs();

    const song = Array.isArray(songs) ? songs.find(one => one.slug === name && slug(one.artists[0] ?? '') === artist) : undefined;
    if (song) return <Found song={song} />;
    if (!songs) return <main />;
    return <Missing failed={songs === 'failed'} />;
}

function Missing({ failed }: { failed: boolean }) {
    const { t } = useTranslation();
    useHead(t('noSong'), { missing: true });

    if (failed) return <main><p className="page-said">{t('songsFailed')}</p></main>;
    return (
        <main>
            <p className="page-said">{t('noSong')}</p>
            <p><Link className="page-back" to={songsAddress}>{t('allSongs')}</Link></p>
        </main>
    );
}

function Found({ song }: { song: Song }) {
    const { t } = useTranslation();
    const read = useChords(song);
    const chords = read === 'failed' ? null : read;
    const facts = chords && [
        chords.key && t('factKey', { key: chords.key }),
        chords.meter,
        chords.beatsPerMinute && t('factTempo', { number: Math.round(chords.beatsPerMinute) }),
    ].filter(Boolean).join(', ');

    const [address] = useSearchParams(), asked = seenIn(address, chords ? offeredIn(chords) : []);
    const named = { song: song.title, artist: song.artists.join(', ') };
    useHead(t(`songHead${chords?.score ? 'Score' : ''}${song.language ? '' : 'NoWords'}` as const, named), {
        description: [
            t(song.language ? 'songSays' : 'songSaysNoWords', named),
            chords?.score && t('songHasScore'),
            chords && t('songHasCharts'),
            facts && `${facts}.`,
            chords?.recording && t('songHasRecording'),
        ].filter(Boolean).join(' '),
        about: { is: 'song', name: song.title, artists: song.artists.map(name => ({ name, address: artistAddress(name) })), language: song.language },
        picture: songPictureAddress(song, asked.view ?? 'arrangement', asked.part),
        shows: asked.view ? `?${withSeen(new URLSearchParams(), asked.view, asked.part)}` : '',
    });

    useEffect(() => {
        countVisit(song.id);
    }, [song]);

    if (read === 'failed') return <main><p className="page-said">{t('songsFailed')}</p></main>;

    const when = day(song.added, language);

    return (
        <main className="song">
            <header className="page-head">
                <div className="page-title">
                    <Link className="page-arrow" to={songsAddress} aria-label={t('allSongs')} title={t('allSongs')}>
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4.5M11 5l-7 7 7 7" /></svg>
                    </Link>
                    <h1>{song.title}</h1>
                </div>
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
                    {/* (what is said here comes with the chords: till then the line keeps its height) */}
                    <span>{chords === undefined ? '\u00a0' : chords?.madeBy ? t('workedOutBy', { who: chords.madeBy, when }) : t('workedOut', { when })}</span>
                </p>
                <PaperName />
            </header>
            {chords === undefined ? <p className="song-coming" role="status"><Ring part={null} turning /><span>{t('viewLoading')}</span></p>
                : chords ? <Music key={song.id} song={song} chords={chords} /> : <p className="page-said">{t('noSheet')}</p>}
        </main>
    );
}

function Music({ song, chords }: { song: Song; chords: Chords }) {
    const { t } = useTranslation();
    const artists = song.artists.join(', ');
    const [asked, setShown] = useState(asRecorded);
    const offered = useMemo(() => offeredIn(chords), [chords]);
    // (the server does not know the view last chosen: a page whose address names none comes as its arrangement)
    const { way, setWay, view, part, open: see } = useAsked(song.id, offered, () => keptChoice().view);
    const { capo, elsewhere, setCapo, takeWay } = capoOf(chords.arrangement, [way, setWay], [asked.capo, fret => setShown(shown => ({ ...shown, capo: fret }))]);
    const shown = useMemo(() => ({ ...asked, capo: elsewhere }), [asked, elsewhere]);
    // its text with chords: to be copied, to be saved
    const sheet = useMemo(() => sheetOf(chords.arrangement, way, fret => t('capoOn', { fret: fret + shown.capo })), [chords, way, shown.capo, t]);
    const settings = useMemo(() => settingsOf(shown), [shown]);
    // the language what is told of the song is read in; null: the page's
    const [told, setTold] = useState<string | null>(null);
    // what the chords held down are shown on, for any song
    const [instrument, setInstrument] = useState<Instrument>('guitar');
    // how the lead sheet writes the chords, for any song; the parts of this score not shown
    const [writing, setWriting] = useState<Writing>('slashes');
    const [hiddenParts, setHiddenParts] = useState<ReadonlySet<number>>(new Set());
    // how the chords were shown last, for any song (the server does not know it)
    useEffect(() => {
        const kept = keptChoice();
        setShown(shown => ({ ...shown, ...kept.shown }));
        if (kept.instrument) setInstrument(kept.instrument);
        if (kept.writing) setWriting(kept.writing);
    }, []);
    const show = (next: Shown) => {
        setShown(next);
        keepChoice({ shown: { alteration: next.alteration, simple: next.simple, degrees: next.degrees } });
    };
    const take = (next: Instrument) => {
        setInstrument(next);
        keepChoice({ instrument: next });
    };
    const write = (next: Writing) => {
        setWriting(next);
        keepChoice({ writing: next });
    };
    // another view, drawn for a moment to be saved (song/Download.tsx)
    const [drawn, draw] = useState<View | null>(null);
    const seen = drawn ?? view;
    const box = useRef<HTMLDivElement>(null);
    // the views to choose from stay above when the page is scrolled past them: another view then opens at its beginning
    const { mark, bar, toViewsStart } = useStuck([shown, chords]);
    const lastPart = useRef(part);
    if (view === 'tabs') lastPart.current = part;
    const open = (next: View) => {
        see(next, next === 'tabs' ? lastPart.current : null);
        keepChoice({ view: next });
        toViewsStart();
    };
    const zoom = useZoom(box, seen);
    const { listed, list } = useListed(box, toViewsStart);

    const [work, setWork] = useState<typeof Work | null>(null);
    const [wanted, setWanted] = useState<number | null>(null);
    useEffect(() => {
        if (!import.meta.env.SSR) void import('./song/work.tsx').then(setWork);
    }, []);

    const loading = <p className="song-said">{t('viewLoading')}</p>;
    return (
        <ChordsViewProvider value={settings}>
            <div className="song-top" ref={mark} />
            <div className="song-above"><div className="song-bar" ref={bar} data-stays-above>
                <div className="song-views" role="tablist" aria-label={t('views')}>
                    {offered.map(one => (
                        <button type="button" key={one} role="tab" aria-selected={one === view} aria-label={t(`view_${one}`)} title={t(`view_${one}`)}
                            onClick={() => open(one)}><Sign of={one} /><span className="named">{t(`view_${one}`)}</span></button>
                    ))}
                </div>
                <Tools shown={shown} onShow={show} capo={capo} onCapo={setCapo} tonality={chords.key}
                    own={work && <>
                        {view !== 'score' && view !== 'tabs' && view !== 'commentary' && <work.Easier chordsId={chords.id} way={way} onWay={takeWay} elsewhere={elsewhere} listed={listed} onList={list}
                            instrument={instrument} onInstrument={take} label={t('easier')} listLabel={t('listAllShapes')} instruments={[['guitar', t('onGuitar')], ['piano', t('onPiano')]]} />}
                        {view === 'lead' && <work.LeadWriting chordsId={chords.id} way={way} writing={writing} onWriting={write} label={t('leadNotes')} />}
                        {view === 'score' && <work.ScoreParts chordsId={chords.id} hidden={hiddenParts} onHidden={setHiddenParts} label={t('scoreParts')} />}
                    </>} chords={() => sheet.asChords(settings)}
                    title={`${artists} – ${song.title}`} material={{ song, chords, sheet, shown, view, part, capo, told, draw, work, way }} />
            </div></div>

            <section className={`song-view song-${seen}`} ref={box} style={{ '--zoom': zoom } as React.CSSProperties}>
                {work && <work.Held chordsId={chords.id} view={seen} box={box} way={way} onWay={takeWay} elsewhere={elsewhere} instrument={instrument} onInstrument={take} listed={listed} onList={list} />}
                {seen === 'arrangement'
                    ? <ArrangementPage arrangement={chords.arrangement} zoom={zoom} way={way} columns={drawnColumns()} Following={work?.Sounds}
                        onPress={thing => (work ? work.pressed(thing) : setWanted(Number(thing.getAttribute('data-t'))))} />
                    : work ? <work.View name={seen} chordsId={chords.id} zoom={zoom} tone={shown.tone} way={way} writing={writing} hiddenParts={hiddenParts} pageCapo={{ fret: capo, put: setCapo }} pagePart={{ index: part, put: index => see('tabs', index) }} told={told} onTold={setTold} waiting={loading} failed={<p className="song-said">{t('songsFailed')}</p>} /> : loading}
                {/* (a piece without words states no language) */}
                {seen === 'arrangement' && song.language && <Plain song={song} chords={chords} sheet={sheet} shown={shown} way={way} />}
            </section>

            {work && <work.Following view={view} box={box} />}
            {work
                ? <work.Player chordsId={chords.id} title={song.title} artists={artists} tone={shown.tone} way={way} wanted={wanted} />
                : <PlayerShell parts title={song.title} sub={t('playerLoading')} label={t('play')} onPlay={() => setWanted(0)} />}
            {!work && wanted !== null && <WaitBox part={0} />}
        </ChordsViewProvider>
    );
}
