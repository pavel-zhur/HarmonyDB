// The player at the bottom of a song's page (and of a track's): where the music is, play and pause, the time; the loop,
// the tempo with the trainer, the sound — whole or by instruments, each with its switch, volume and "only this", the
// metronome, the chords' sound, the count-in before the loop —, and the clip.
//
//   <PlayerBar source={…} piece={…} />   opens the source in the page's player; leaving the page stops it
//   <ClipBox />                          the clip, where the page shows it (above the bar)

import { Fragment, useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../kit/Icon';
import { MenuItem, MenuTitle, Popover } from '../kit/Popover';
import { Seg, Switch } from '../kit/controls';
import { sectionAt, type Piece } from '../analysis/piece';
import { PlayButton, PlayerShell, SkipButton, WaitBox } from './PlayerShell';
import { openingVolume, player, stemOrder, useClock, usePlayer, type PlayerSource, type PlayerState, type RowName } from './controller';
import { MAX_TEMPO, MIN_TEMPO } from './sound/types';
import './player.css';

const clock = (seconds: number) => {
    const s = Math.max(0, Math.floor(seconds));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * The source of the page in the player: opened when the bar shows it, stopped when the page goes. `coming`: the source is
 * still being read — the bar stands already, and play asked for now begins once it can.
 */
export function PlayerBar({ source, piece, coming = false }: { source: PlayerSource | null; piece?: Piece | null; coming?: boolean }) {
    const { t } = useTranslation();
    const state = usePlayer();
    const key = source ? (source.kind === 'analysis' ? source.chordsId : `${source.track.service}:${source.track.id}`) : null;

    useEffect(() => {
        if (!source) return;
        player.open(source);
        return () => player.close(source);
        // the source object is new on every render; its identity is its key
    }, [key]);

    useEffect(() => {
        if (source?.kind === 'analysis') player.setPiece(piece ?? null);
    }, [key, piece]);

    const fill = useRef<HTMLElement>(null);
    const time = useRef<HTMLSpanElement>(null);
    const total = useRef<HTMLSpanElement>(null);
    const onTime = useCallback((position: number) => {
        const duration = player.getState().duration;
        if (fill.current) fill.current.style.width = duration ? `${Math.min(100, position / duration * 100)}%` : '0';
        if (time.current) time.current.textContent = clock(position);
        if (total.current) total.current.textContent = ` / ${clock(duration)}`;
    }, []);
    useClock(onTime);

    const [pop, setPop] = useState<{ which: 'tempo' | 'mixer'; anchor: HTMLElement } | null>(null);
    const open = (which: 'tempo' | 'mixer') => (e: React.MouseEvent<HTMLButtonElement>) => setPop(pop?.which === which ? null : { which, anchor: e.currentTarget });

    if (!source) return coming ? <PlayerShell parts title="" sub={t('player.loading')} label={t('player.play')} onPlay={() => player.toggle()} /> : null;
    const title = source.kind === 'analysis' ? source.title : source.track.title ?? '';
    const sub = source.kind === 'analysis' ? source.subtitle : source.track.artists.map(a => a.name).filter(Boolean).join(', ');
    const ready = state.status === 'ready', failed = state.status === 'failed';
    const playing = state.playing || state.counting;
    // (nothing to tell once all of it has come; a track's stream does not say how much has)
    const part = source.kind === 'analysis' && state.loaded < 1 ? state.loaded : null;
    // (an analysis has sections to go between, or is still being read; one without them, none)
    const sections = source.kind === 'analysis' && (!piece || state.hasSections);

    const seekAt = (e: PointerEvent<HTMLDivElement>) => {
        const box = e.currentTarget.getBoundingClientRect();
        if (ready && state.duration) player.seek((e.clientX - box.left) / box.width * state.duration);
    };

    return (
        <>
        {(state.waiting || state.starting || state.buffering) && <WaitBox part={part} />}
        <div className="pl-bar">
            <div className="pl-track" title={t('player.seek')} role="slider" aria-label={t('player.seek')} aria-valuemin={0} aria-valuemax={Math.round(state.duration)}
                onPointerDown={e => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    seekAt(e);
                }}
                onPointerMove={e => { if (e.buttons) seekAt(e); }}>
                {state.loop && state.duration > 0 && (
                    <span className="lp" style={{ left: `${state.loop.start / state.duration * 100}%`, width: `${(state.loop.end - state.loop.start) / state.duration * 100}%` }} />
                )}
                <i ref={fill} />
            </div>
            {sections && <Parts piece={piece ?? null} />}
            <div className="pl-row2">
                {sections && <SkipButton back label={t('player.sectionBefore')} disabled={!ready || !state.hasSections} onClick={() => player.skipSection(-1)} />}
                <PlayButton face={failed ? 'play' : !ready || state.starting || state.buffering ? 'coming' : playing ? 'pause' : 'play'} part={part}
                    label={t(failed ? 'common.retry' : playing || state.waiting || state.starting ? 'player.pause' : 'player.play')} onClick={() => player.toggle()} />
                {sections && <SkipButton label={t('player.sectionNext')} disabled={!ready || !state.hasSections} onClick={() => player.skipSection(1)} />}
                <span className="pl-info">
                    <b>{title}</b>
                    <span>{!ready && !failed ? t('player.loading') : failed ? state.error : state.counting ? t('player.counting') : sub}</span>
                </span>
                <span className="pl-time"><span ref={time} /><span className="pl-total" ref={total} /></span>
                <button type="button" className={state.loop ? 'pl-btn on' : 'pl-btn'} disabled={!ready} aria-pressed={!!state.loop}
                    title={t(state.loop ? 'player.loopOff' : 'player.loop')} aria-label={t('player.loop')} onClick={() => player.toggleLoop()}>
                    <Icon name="loop" />
                </button>
                <button type="button" className={state.tempo !== 100 || state.trainer ? 'pl-btn on' : 'pl-btn'} title={t('player.tempo')} onClick={open('tempo')}>{state.tempo}%</button>
                <button type="button" className={mixerChanged(state) ? 'pl-btn on' : 'pl-btn'} title={t('player.sound')} aria-label={t('player.sound')} onClick={open('mixer')}>
                    <Icon name="mixer" />
                </button>
                {state.hasVideo && (
                    <button type="button" className={state.clip ? 'pl-btn on' : 'pl-btn'} aria-pressed={state.clip} title={t('player.clip')} aria-label={t('player.clip')}
                        onClick={() => void player.setClip(!state.clip)}>
                        <Icon name="yt" />
                    </button>
                )}
            </div>
            <Popover anchor={pop?.which === 'tempo' ? pop.anchor : null} onClose={() => setPop(null)} width={340} label={t('player.tempo')}>
                <TempoMenu state={state} />
            </Popover>
            <Popover anchor={pop?.which === 'mixer' ? pop.anchor : null} onClose={() => setPop(null)} width={380} label={t('player.sound')}>
                <MixerMenu state={state} />
            </Popover>
        </div>
        </>
    );
}

/**
 * The song's sections, under the track of time: each as wide as it lasts (none narrower than its name: the row then runs
 * past the screen, and keeps the section that sounds in sight). A tap plays from there. Empty until the piece is read.
 */
function Parts({ piece }: { piece: Piece | null }) {
    const row = useRef<HTMLDivElement>(null);
    const lit = useRef<Element | null>(null);
    const onTime = useCallback((position: number) => {
        const box = row.current, next = piece && box ? box.querySelector(`[data-part='${sectionAt(piece, position)}']`) : null;
        if (next === lit.current) return;
        lit.current?.classList.remove('now');
        next?.classList.add('now');
        lit.current = next;
        if (!box || !next) return;
        const place = next.getBoundingClientRect(), room = box.getBoundingClientRect();
        box.scrollTo({ left: box.scrollLeft + place.left - room.left - (room.width - place.width) / 2, behavior: 'smooth' });
    }, [piece]);
    useClock(onTime);

    const sections = piece?.sections ?? [];
    // (before the first, between two, after the last there may be music of no section)
    const gap = (from: number, to: number) => to - from > 0.01 && <span style={{ flexGrow: to - from }} />;
    return (
        <div className="pl-parts" ref={row}>
            {sections.map((section, i) => (
                <Fragment key={i}>
                    {gap(sections[i - 1]?.end ?? 0, section.start)}
                    <button type="button" data-part={i} title={section.name} style={{ flexGrow: section.end - section.start }} onClick={() => player.playFrom(section.start)}>{section.name}</button>
                </Fragment>
            ))}
            {piece && sections.length > 0 && gap(sections[sections.length - 1]!.end, piece.duration)}
        </div>
    );
}

/** Not as a recording opens: it, the metronome and the open view's sound, at their normal loudness. */
function mixerChanged({ source, view, mix, byStems, solo, master }: PlayerState): boolean {
    const views = (['chords', 'notes', 'score'] as const).some(name => mix[name].on !== (name === view));
    return byStems || !!solo || master !== 1 || (source?.kind === 'analysis' && !mix.metronome.on) || (source?.kind === 'analysis' && views) || mix.recording.volume !== openingVolume(source) || !mix.recording.on;
}

function TempoMenu({ state }: { state: PlayerState }) {
    const { t } = useTranslation();
    return (
        <>
            <MenuTitle>{t('player.tempo')}</MenuTitle>
            <div className="pl-tempo">
                <span className="step">
                    <button type="button" aria-label={t('player.slower')} onClick={() => player.setTempo(state.tempo - 5)}>−</button>
                    <span className="v">{state.tempo}%</span>
                    <button type="button" aria-label={t('player.faster')} onClick={() => player.setTempo(state.tempo + 5)}>+</button>
                </span>
                <input type="range" min={MIN_TEMPO * 100} max={MAX_TEMPO * 100} value={state.tempo} aria-label={t('player.tempo')} onChange={e => player.setTempo(Number(e.target.value))} />
            </div>
            {state.tempo !== 100 && <button type="button" className="lnk pl-tempoback" onClick={() => player.setTempo(100)}>{t('player.tempoBack')}</button>}
            <p className="note pl-note">{t('player.tempoNote')}</p>
            <hr />
            <MenuItem check on={state.trainer} sub={t('player.trainerSub')} onClick={() => player.setTrainer(!state.trainer)}>{t('player.trainer')}</MenuItem>
        </>
    );
}

function MixerMenu({ state }: { state: PlayerState }) {
    const { t } = useTranslation();
    const analysis = state.source?.kind === 'analysis';
    // the parts of the notes or of the score, while they sound
    const parts = (name: 'notes' | 'score') => state.voices[name] && state.mix[name].on && state.parts[name].length > 1 && state.parts[name].map((part, i) => (
        <div className="pl-mxr sub" key={`${name} ${i}`}>
            <span className="pl-mxn">{part.name}</span>
            <Switch on={part.on} label={part.name} onChange={on => player.setPart(name, i, { on })} />
            <Volume value={part.volume} label={part.name} onChange={volume => player.setPart(name, i, { volume })} />
            <span />
        </div>
    ));
    const line = (name: RowName, label: string, sub = false) => {
        // with one instrument alone, the others are silent and look so; a tap on one of them lets them all sound again
        const silenced = sub && !!state.solo && state.solo !== name;
        return (
        <div className={sub ? 'pl-mxr sub' : 'pl-mxr'} key={name}>
            <span className="pl-mxn">{label}</span>
            <Switch on={state.mix[name].on && !silenced} label={label} onChange={on => {
                if (silenced) player.setSolo(null);
                player.setRow(name, { on });
            }} />
            <Volume value={state.mix[name].volume} label={label} onChange={volume => player.setRow(name, { volume })} />
            {sub
                ? <button type="button" className={state.solo === name ? 'pl-btn on' : 'pl-btn'} aria-pressed={state.solo === name} title={t('player.only')}
                    onClick={() => player.setSolo(name as typeof stemOrder[number])}>{t('player.onlyShort')}</button>
                : <span />}
        </div>
        );
    };
    return (
        <>
            <MenuTitle>{t('player.sound')}</MenuTitle>
            <div className="pl-mixer">
                <div className="pl-mxr">
                    <span className="pl-mxn"><b>{t('player.master')}</b></span>
                    <span />
                    <Volume value={state.master} label={t('player.master')} onChange={master => player.setMaster(master)} />
                    <span />
                </div>
                {analysis && state.stems.length > 0 && (
                    <div className="pl-mxseg">
                        <Seg value={state.byStems ? 'stems' : 'whole'} onChange={v => player.setByStems(v === 'stems')}
                            options={[['whole', t('player.whole')], ['stems', t('player.byInstruments')]]} />
                    </div>
                )}
                {state.byStems
                    ? state.stems.map(stem => line(stem, t(`player.stem.${stem}`), true))
                    : line('recording', t('player.recording'))}
                {state.stemsLoading && <p className="note pl-note">{t('player.stemsLoading', { done: state.stemsLoading.done, total: state.stemsLoading.total })}</p>}
                {analysis && state.hasBeats && (
                    <>
                        {line('metronome', t('player.metronome'))}
                        {line('chords', t('player.chordSound'))}
                        {state.voices.notes && line('notes', t('player.notesSound'))}
                        {parts('notes')}
                        {state.voices.score && line('score', t('player.scoreSound'))}
                        {parts('score')}
                        <div className="pl-mxr">
                            <span className="pl-mxn">{t('player.countIn')}</span>
                            <Switch on={state.countIn} label={t('player.countIn')} onChange={on => player.setCountIn(on)} />
                            <span className="muted small pl-mxwide">{t('player.countInSub')}</span>
                        </div>
                    </>
                )}
            </div>
            {!analysis && <p className="note pl-note">{t('player.afterAnalysis')}</p>}
        </>
    );
}

/** How loud: 100% is normal, up to twice as loud; a tap on the number makes it normal again. */
function Volume({ value, label, onChange }: { value: number; label: string; onChange: (value: number) => void }) {
    const { t } = useTranslation();
    return (
        <span className="pl-vol">
            <input type="range" min={0} max={200} step={5} value={Math.round(value * 100)} aria-label={t('player.volumeOf', { name: label })}
                onChange={e => onChange(Number(e.target.value) / 100)} />
            <button type="button" title={t('player.volumeBack')} onClick={() => onChange(1)}>{Math.round(value * 100)}%</button>
        </span>
    );
}

/** The clip, in step with the sound, where the page shows it. */
export function ClipBox() {
    const { t } = useTranslation();
    const state = usePlayer();
    const box = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const video = player.clipElement();
        if (!state.clip || !video || !box.current) return;
        box.current.appendChild(video);
        return () => video.remove();
    }, [state.clip]);
    if (!state.clip) return null;
    return <div className="pl-clip"><div className="pl-vid" ref={box} aria-label={t('player.clip')} /></div>;
}
