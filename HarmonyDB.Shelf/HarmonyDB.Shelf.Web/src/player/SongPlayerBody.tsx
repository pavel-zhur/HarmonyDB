// The player of a song's page: with an analysis open, its own recording (the chords and bars of its views and its sheet
// are on its times — the sheet is told what sounds, and a tap on its timed chords and words plays from there);
// otherwise the recording of the song chosen to listen to. Another recording chosen while an analysis is open plays
// instead of the analysis's; a tap in the analysis (a chord, a bar, "play from here") chooses its recording again and
// goes there (analysis/clock.ts).
//
// (Loaded with the song's page by SongPlayer.tsx.)

import { useEffect } from 'react';
import { useSongRecordings } from '../data/recordings';
import type { TrackRoute } from '../data/media';
import { sheetTime } from '../chords/time';
import { chooseAnalysis, useChosenRecording, usePlaysAnalysis } from '../screens/recordings/choice';
import { analysisPlayer, offerAnalysis } from '../analysis/clock';
import { AnalysisPlayer } from './AnalysisPlayer';
import { ClipBox, PlayerBar } from './PlayerBar';
import { player } from './controller';

type SongPath = { playlistId: string; songId: string; share?: string | null };

export function SongPlayerBody({ song, analysisId, analysisShare, boundTracks = false }: { song: SongPath | null; analysisId: string | null; analysisShare?: string | null; boundTracks?: boolean }) {
    const playsAnalysis = usePlaysAnalysis(song);
    // a timed chord's "play from here", in the analysis's sheet: whichever recording plays now
    useEffect(() => (analysisId ? sheetTime.onPlayFrom(seconds => analysisPlayer.playFrom(seconds)) : undefined), [analysisId]);
    // what was asked for and has not begun is not wanted once the page is left
    useEffect(() => () => player.forgetWanted(), []);
    if (analysisId && (!song || playsAnalysis)) return <AnalysisPlayer chordsId={analysisId} share={analysisShare ?? null} />;
    return song ? <RecordingPlayer song={song} analysisOpen={!!analysisId} boundTracks={boundTracks} /> : null;
}

function RecordingPlayer({ song, analysisOpen, boundTracks }: { song: SongPath; analysisOpen: boolean; boundTracks: boolean }) {
    // bound: the addresses asked through the song (its link, when it came by one) — only its own recordings are signed
    const route: TrackRoute | null = !boundTracks ? null
        : song.share ? { kind: 'link', token: song.share, songId: song.songId }
        : { kind: 'song', playlistId: song.playlistId, songId: song.songId };
    const recordings = useSongRecordings(song);
    const chosen = useChosenRecording(recordings.data);
    useEffect(() => {
        if (!analysisOpen) return;
        offerAnalysis(() => chooseAnalysis(song));
        return () => offerAnalysis(null);
    }, [analysisOpen, song.playlistId, song.songId]);
    return (
        <>
            <ClipBox />
            <PlayerBar source={chosen ? { kind: 'track', track: chosen.track, route } : null} />
        </>
    );
}
