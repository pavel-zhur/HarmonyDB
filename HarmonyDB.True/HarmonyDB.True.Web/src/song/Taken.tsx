// How a chord held down is taken (TakenChord, the window's inside): on the guitar or the piano, in the arrangement's variant
// chosen, and on the guitar the way chosen; and all the song's chords so, listed at the head of the view (AllTaken).

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { playChord } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/chords/sound';
import { chordData, chordName, useChordsView } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/chords/view';
import { analysisQuery } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/data/analysis';
import { Seg } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/kit/controls';
import { Icon } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/kit/Icon';
import { capoAt } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/arrangement/readings';
import type { Way } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/arrangement/wayOf';
import type { RepresentationSettings } from '../shelf.ts';
import { Grid } from './Fingerings.tsx';
import { Keys } from './Keys.tsx';
import { allTaken, chordAt, chordOver, guitarOf, guitars, pitchesOf, soundingAt, takenAs, tunedAsUsual, variantOf, type Arrangement, type Instrument, type Taken } from './shapes.ts';

/** A chord as the page has it: its data and name there, when, and the way the page was read. */
export interface Held {
    element: HTMLElement;
    data: string;
    name: string;
    pitches: number[] | null;
    time: number;
    way: Way;
    /** what the page's chords were shown in */
    view: RepresentationSettings;
    /** in a score, which is not read by the way: the chord in the recording's key */
    recorded: string | null;
}

/** The arrangement's chord that is held. */
export const heldIn = (arrangement: Arrangement, { data, recorded, time, way }: Pick<Held, 'data' | 'recorded' | 'time' | 'way'>, view: RepresentationSettings) =>
    (recorded === null ? chordAt(arrangement, way, data, time, view) : chordOver(arrangement, recorded, time));

export function useArrangement(chordsId: string): { arrangement: Arrangement | null; waits: 'viewLoading' | 'songsFailed' | 'noShape' } {
    const { data, isError } = useQuery(analysisQuery(chordsId));
    return { arrangement: data?.content?.arrangement ?? null, waits: data ? 'noShape' : isError ? 'songsFailed' : 'viewLoading' };
}

function useNamed() {
    const { t } = useTranslation();
    return (one: Taken) => (one.capo ? `${one.name} · ${t('capoOn', { fret: one.capo })}` : one.name);
}

interface Choice { way: Way; onWay: (way: Way) => void; /** the fret of a capo no way has; 0: none */ elsewhere: number; instrument: Instrument; onInstrument: (instrument: Instrument) => void; listed: boolean; /** null: the list is not offered there */ onList: ((all: boolean) => void) | null }

export function TakenChord({ held, chordsId, ...choice }: { held: Held; chordsId: string } & Choice) {
    const { t } = useTranslation();
    const { arrangement, waits } = useArrangement(chordsId);
    if (!arrangement) return <div className="held-chord"><header><b>{held.name}</b></header><p>{t(waits)}</p></div>;
    return <Taking held={held} arrangement={arrangement} {...choice} />;
}

function Taking({ held, arrangement, way, onWay, elsewhere, instrument, onInstrument, listed, onList }: { held: Held; arrangement: Arrangement } & Choice) {
    const { t } = useTranslation();
    const view = useChordsView(), named = useNamed();
    const variant = variantOf(arrangement, way.variant), fingering = guitarOf(variant, way.fingering), ways = guitars(variant);

    const pressed = heldIn(arrangement, held, held.view), chord = pressed && soundingAt(variant, pressed);
    const name = chord ? chordName(chord.name, view) : held.name;
    const play = () => (chord ? playChord(chordData(chord.name, view), name, null, Promise.resolve(pitchesOf(chord, view)))
        : playChord(held.data, held.name, null, held.pitches && Promise.resolve(held.pitches)));
    const shape = chord && fingering ? takenAs(chord, fingering, view) : null;
    // (a capo that moves in the song: where it is here)
    const moved = chord && fingering?.capoChanges.length ? capoAt(fingering, chord.place) : 0;
    // the shape by its own name, where the capo makes another chord of it
    const by = shape && [shape.name !== name && shape.name, moved > 0 && t('capoOn', { fret: moved })].filter(Boolean).join(' · ');

    return (
        <div className="held-chord">
            <header>
                <b>{name}</b>
                <button type="button" className="tool" aria-label={t('chordAgain')} title={t('chordAgain')} onClick={play}><Icon name="vol" /></button>
            </header>
            <div className="held-shape">
                {instrument === 'piano' ? (chord ? <Keys pitches={pitchesOf(chord, view)} /> : <p>{t('noShape')}</p>)
                    : shape ? <Grid name={by!} frets={shape.frets} /> : <p>{t('noShape')}</p>}
                {instrument === 'guitar' && shape && ways.length === 1 && (fingering!.capo > 0 || !tunedAsUsual(fingering!)) && <p>{named(fingering!)}</p>}
                {elsewhere > 0 && <p>{t('capoOn', { fret: elsewhere })}</p>}
            </div>
            <Seg value={instrument} options={[['guitar', t('onGuitar')], ['piano', t('onPiano')]]} onChange={onInstrument} />
            {arrangement.variants.length > 1 && <Seg value={variant.id} options={arrangement.variants.map(one => [one.id, one.name])} onChange={id => onWay({ ...way, variant: id === arrangement.variants[0]!.id ? null : id })} />}
            {instrument === 'guitar' && ways.length > 1 && <Seg value={elsewhere ? null : fingering!.id} options={ways.map(one => [one.id, named(one)])} onChange={id => onWay({ ...way, fingering: id === guitarOf(variant, null)!.id ? null : id })} />}
            {onList && <label className="list-all"><input type="checkbox" checked={listed} onChange={() => onList(!listed)} />{t('listShapes')}</label>}
        </div>
    );
}

export function AllTaken({ chordsId, way, elsewhere, instrument, onClose }: { chordsId: string; way: Way; elsewhere: number; instrument: Instrument; onClose: () => void }) {
    const { t } = useTranslation();
    const view = useChordsView(), named = useNamed();
    const { arrangement } = useArrangement(chordsId);
    const all = useMemo(() => (arrangement ? allTaken(arrangement, way, instrument, view) : []), [arrangement, way, instrument, view]);
    if (!arrangement) return null;
    const variant = variantOf(arrangement, way.variant), fingering = instrument === 'guitar' ? guitarOf(variant, way.fingering) : null;
    const none = instrument === 'guitar' && !all.some(one => one.shape);
    return (
        <div className="all-taken">
            <header>
                <span>{[t(instrument === 'guitar' ? 'onGuitar' : 'onPiano'), arrangement.variants.length > 1 && variant.name, fingering && (elsewhere ? t('capoOn', { fret: elsewhere }) : named(fingering))].filter(Boolean).join(' · ')}</span>
                <button type="button" className="tool" aria-label={t('unlistShapes')} title={t('unlistShapes')} onClick={onClose}><Icon name="x" /></button>
            </header>
            {none ? <p>{t('noShape')}</p> : (
                <ul>
                    {all.map(({ name, by, shape, pitches }, i) => (
                        <li key={i}>
                            <b dangerouslySetInnerHTML={{ __html: name }} />
                            {by && <small>{by}</small>}
                            {instrument === 'piano' ? <Keys pitches={pitches} /> : shape ? <Grid name="" frets={shape.frets} /> : <small>{t('noShape')}</small>}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
