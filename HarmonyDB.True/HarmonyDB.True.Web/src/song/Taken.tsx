// How a chord held down is taken (TakenChord, the window's inside): on the guitar or the piano, in the arrangement's variant
// chosen, and on the guitar the way chosen; and all the song's chords so, listed at the head of the view (AllTaken).

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { playChord } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/chords/sound';
import { chordData, chordName, useChordsView } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/chords/view';
import { analysisQuery } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/data/analysis';
import { Seg } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/kit/controls';
import { Icon } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/kit/Icon';
import { Grid } from './Fingerings.tsx';
import { Keys } from './Keys.tsx';
import { allTaken, capoAt, chordAt, guitarOf, guitars, pitchesOf, soundingAt, takenAs, tunedAsUsual, variantOf, type Arrangement, type Taken, type Way } from './shapes.ts';

/** A chord as the page has it: its data and name there, the chord it sounds, when, and the variant and the way the page shows. */
export interface Held {
    element: HTMLElement;
    data: string;
    name: string;
    sounds: string;
    pitches: number[] | null;
    time: number;
    variant: string | null;
    fingering: string | null;
}

function useArrangement(chordsId: string): { arrangement: Arrangement | null; waits: 'viewLoading' | 'songsFailed' | 'noShape' } {
    const { data, isError } = useQuery(analysisQuery(chordsId));
    return { arrangement: data?.content?.arrangement ?? null, waits: data ? 'noShape' : isError ? 'songsFailed' : 'viewLoading' };
}

function useNamed() {
    const { t } = useTranslation();
    return (one: Taken) => (one.capo ? `${one.name} · ${t('capoOn', { fret: one.capo })}` : one.name);
}

const same = (a: Way | null, b: Way) => a?.instrument === b.instrument && a.variant === b.variant && a.fingering === b.fingering;

export function TakenChord({ held, chordsId, last, onChoose, listed, onList }: {
    held: Held; chordsId: string; last: Way | null; onChoose: (way: Way) => void; listed: Way | null; onList: (way: Way | null) => void;
}) {
    const { t } = useTranslation();
    const { arrangement, waits } = useArrangement(chordsId);
    if (!arrangement) return <div className="held-chord"><header><b>{held.name}</b></header><p>{t(waits)}</p></div>;
    return <Taking held={held} arrangement={arrangement} last={last} onChoose={onChoose} listed={listed} onList={onList} />;
}

function Taking({ held, arrangement, last, onChoose, listed, onList }: {
    held: Held; arrangement: Arrangement; last: Way | null; onChoose: (way: Way) => void; listed: Way | null; onList: (way: Way | null) => void;
}) {
    const { t } = useTranslation();
    const view = useChordsView(), named = useNamed();
    // (it opens in the variant the page shows: what was pressed is what is seen)
    const [variantId, setVariant] = useState(held.variant);
    const variant = variantOf(arrangement, variantId), taken = guitarOf(variant, (variantId === held.variant ? held.fingering : null) ?? last?.fingering ?? null);
    const [fingeringId, setFingering] = useState(taken?.id ?? null);
    const fingering = guitarOf(variant, fingeringId), ways = guitars(variant);
    const way: Way = { instrument: last?.instrument ?? 'guitar', variant: variant.id, fingering: fingering?.id ?? null };
    const isListed = same(listed, way);

    const choose = (next: Partial<Way>) => {
        const to = { ...way, ...next };
        // (another variant has its own ways)
        if (next.variant) to.fingering = guitarOf(variantOf(arrangement, next.variant), way.fingering)?.id ?? null;
        setVariant(to.variant);
        setFingering(to.fingering);
        onChoose(to);
        if (isListed) onList(to);
    };

    const pressed = chordAt(arrangement, held.variant, held.sounds, held.time, view), chord = pressed && soundingAt(variant, pressed);
    const name = chord ? chordName(chord.name, view) : held.name;
    const play = () => (chord ? playChord(chordData(chord.name, view), name, null, Promise.resolve(pitchesOf(chord, view)))
        : playChord(held.data, held.name, null, held.pitches && Promise.resolve(held.pitches)));
    const shape = chord && fingering ? takenAs(chord, fingering, view) : null;
    // (a capo that moves in the song: where it is here)
    const moved = chord && fingering?.capoChanges.length ? capoAt(fingering, chord) : 0;
    // the shape by its own name, where the capo makes another chord of it
    const by = shape && [shape.name !== name && shape.name, moved > 0 && t('capoOn', { fret: moved })].filter(Boolean).join(' · ');

    return (
        <div className="held-chord">
            <header>
                <b>{name}</b>
                <button type="button" className="tool" aria-label={t('chordAgain')} title={t('chordAgain')} onClick={play}><Icon name="vol" /></button>
            </header>
            <div className="held-shape">
                {way.instrument === 'piano' ? (chord ? <Keys pitches={pitchesOf(chord, view)} /> : <p>{t('noShape')}</p>)
                    : shape ? <Grid name={by!} frets={shape.frets} /> : <p>{t('noShape')}</p>}
                {way.instrument === 'guitar' && shape && ways.length === 1 && (fingering!.capo > 0 || !tunedAsUsual(fingering!)) && <p>{named(fingering!)}</p>}
            </div>
            <Seg value={way.instrument} options={[['guitar', t('onGuitar')], ['piano', t('onPiano')]]} onChange={instrument => choose({ instrument })} />
            {arrangement.variants.length > 1 && <Seg value={variant.id} options={arrangement.variants.map(one => [one.id, one.name])} onChange={id => choose({ variant: id })} />}
            {way.instrument === 'guitar' && ways.length > 1 && <Seg value={fingering!.id} options={ways.map(one => [one.id, named(one)])} onChange={id => choose({ fingering: id })} />}
            <label className="held-all"><input type="checkbox" checked={isListed} onChange={() => onList(isListed ? null : way)} />{t('listShapes')}</label>
        </div>
    );
}

export function AllTaken({ chordsId, way, onClose }: { chordsId: string; way: Way; onClose: () => void }) {
    const { t } = useTranslation();
    const view = useChordsView(), named = useNamed();
    const { arrangement } = useArrangement(chordsId);
    const all = useMemo(() => (arrangement ? allTaken(arrangement, way, view) : []), [arrangement, way, view]);
    if (!arrangement) return null;
    const variant = variantOf(arrangement, way.variant), fingering = way.instrument === 'guitar' ? guitarOf(variant, way.fingering) : null;
    const none = way.instrument === 'guitar' && !all.some(one => one.shape);
    return (
        <div className="all-taken">
            <header>
                <span>{[t(way.instrument === 'guitar' ? 'onGuitar' : 'onPiano'), arrangement.variants.length > 1 && variant.name, fingering && named(fingering)].filter(Boolean).join(' · ')}</span>
                <button type="button" className="tool" aria-label={t('unlistShapes')} title={t('unlistShapes')} onClick={onClose}><Icon name="x" /></button>
            </header>
            {none ? <p>{t('noShape')}</p> : (
                <ul>
                    {all.map(({ name, shape, pitches }, i) => (
                        <li key={i}>
                            <b>{name}</b>
                            {shape && shape.name !== name && <small>{shape.name}</small>}
                            {way.instrument === 'piano' ? <Keys pitches={pitches} /> : shape ? <Grid name="" frets={shape.frets} /> : <small>{t('noShape')}</small>}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
