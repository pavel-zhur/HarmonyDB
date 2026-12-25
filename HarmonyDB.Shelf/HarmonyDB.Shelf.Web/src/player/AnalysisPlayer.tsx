// The player of an open analysis: its recording, with what the analysis knows of it — the beats, the chords, the sections,
// the notes and the score to sound beside it —, and its text with chords following the music.
//
//   <AnalysisPlayer chordsId={…} share={token | null} name={{ title, subtitle }} way={…} />
//   name: what the bar calls it, when the page knows it already — the recording is then asked for at once; without it, once
//   the analysis is read
//   way: how the arrangement is read (analysis/views/arrangement/wayOf.ts): the chords that sound are of the variant chosen

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { Notes, Score } from '../data/analysis';
import { useAnalysisPiece } from '../analysis/useAnalysisPiece';
import { keepPlace, takePending } from '../analysis/clock';
import { asWritten, type Way } from '../analysis/views/arrangement/wayOf';
import { onPaper } from '../analysis/paper';
import { voicesOfNotes, voicesOfScore } from '../analysis/voices';
import { numberRepeats, scorePartNames, usePartName } from '../analysis/partNames';
import { sheetTime } from '../chords/time';
import { PlayerBar } from './PlayerBar';
import { player, useClock, usePlayer, type PlayerSource } from './controller';

/** The notes and the score of the analysis open in the player can sound (analysis/voices.ts). */
function useVoices(content: { notes?: Notes; score?: Score } | null): void {
    const open = usePlayer().source?.kind === 'analysis', partName = usePartName();
    const { t } = useTranslation();
    useEffect(() => {
        if (!open || !content) return;
        const { notes, score } = content;
        player.setVoices('notes', notes ? () => voicesOfNotes(notes) : null,
            notes ? [...numberRepeats(notes.parts.map(part => partName(part.name))), ...notes.drums.length ? [t('player.stem.drums')] : []] : []);
        player.setVoices('score', score?.times ? () => voicesOfScore(score) ?? [] : null, score?.times ? scorePartNames(score.musicXml, partName) : []);
    }, [open, content, partName, t]);
}

export function AnalysisPlayer({ chordsId, share, name, way = asWritten }: { chordsId: string; share: string | null; name?: { title: string; subtitle: string }; way?: Way }) {
    const { t } = useTranslation();
    // (a capo is for the hands: the chords sound as they did)
    const sounding = useMemo<Way>(() => ({ variant: way.variant, fingering: null }), [way.variant]);
    const { analysis, piece } = useAnalysisPiece(chordsId, share, sounding);
    useVoices(analysis.data?.content ?? null);
    const header = analysis.data?.header;
    const source: PlayerSource | null = name ? { kind: 'analysis', chordsId, share, ...name }
        : header && analysis.data?.content?.recording ? { kind: 'analysis', chordsId, share, title: header.title ?? '', subtitle: [header.artists.join(', '), t('player.analysisRecording')].filter(Boolean).join(' · ') }
        : null;

    const started = useRef(false);
    // The sheet follows the music once it has been played: it is told the time at every frame and lights by its own
    // times what sounds (chords/time.ts), and a tap on it goes there (playing on, or resting there while paused). Before
    // the first play, and after the end, the sheet is told nothing: a tap on a chord sounds the chord and shows its
    // fingerings.
    useEffect(() => {
        const stop = sheetTime.onSeek(seconds => player.seek(seconds));
        return () => {
            // another recording chosen (or the page left): where this one was, to go on from there when it comes back
            const source = player.getState().source;
            if (source?.kind === 'analysis' && source.chordsId === chordsId) keepPlace(chordsId, player.position());
            stop();
            sheetTime.show(null);
            started.current = false;
        };
    }, [chordsId]);
    const follow = useCallback((position: number, playing: boolean) => {
        if (!piece || player.getState().status !== 'ready') return;
        if (playing) started.current = true;
        else if (started.current && position >= player.getState().duration - 0.05) {
            started.current = false;
            sheetTime.show(null);
        }
        if (started.current) sheetTime.show(onPaper() ? null : position);
    }, [piece]);
    useClock(follow);

    // a tap in the analysis made while another recording played: done once the analysis's recording is open
    const state = usePlayer();
    useEffect(() => {
        if (state.status === 'ready' && state.source?.kind === 'analysis') takePending()?.();
    }, [state.status, state.source]);

    return <PlayerBar source={source} piece={piece} coming={analysis.isPending} />;
}
