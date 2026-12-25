// A chord held down: a ring comes around it, slowly, larger than the finger; once it has closed, the chord sounds and its
// fingerings open. Let go sooner, the ring melts, and the press is the tap it would have been.
// The chords are found in the view by what they carry: the text's by the sheet's own attribute, the others' by data-chord
// (with data-shown, the name; data-pitches, the notes it sounds with there).

import { useCallback, useEffect, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { chordDataParser } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/chords/analysis';
import { fingerings } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/chords/fingerings';
import { playChord } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/chords/sound';
import { Icon } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/kit/Icon';
import { swallowPress } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/kit/outside';
import { Popover } from '../shelf.ts';

/** How long until the ring closes, and how long it melts, ms (the ring's own time is in song.css, from here). */
const CLOSES = 900, MELTS = 150;
/** A finger that has gone this far is not holding, px. */
const STILL = 12;
/** The ring's least size, and its room around the chord, px. */
const LEAST = 84, AROUND = 44;

interface Chord { element: HTMLElement; data: string; name: string; pitches: number[] | null }

function chordAt(target: EventTarget | null): Chord | null {
    // (on the time line a chord is its whole block)
    const element = target instanceof Element ? target.closest<HTMLElement>('b.chord[chord-data], .an-tch, [data-chord]:not(.an-tch *)') : null;
    const named = element?.matches('.an-tch') ? element.querySelector<HTMLElement>('[data-chord]') : element;
    if (!element || !named) return null;
    const data = named.getAttribute('data-chord') ?? named.getAttribute('chord-data')!;
    if (!chordDataParser.getNotes(data)) return null;
    let name = named.getAttribute('data-shown');
    if (name === null) {
        const drawn = named.cloneNode(true) as HTMLElement;
        drawn.querySelector('.chord-degree')?.remove();
        name = drawn.textContent!;
    }
    return { element, data, name, pitches: named.getAttribute('data-pitches')?.split(' ').map(Number) ?? null };
}
const sound = (chord: Chord) => playChord(chord.data, chord.name, null, chord.pitches && Promise.resolve(chord.pitches));

interface Drawn { key: number; left: number; top: number; width: number; height: number; melting: boolean }

export function Held({ box }: { box: RefObject<HTMLElement | null> }) {
    const [ring, setRing] = useState<Drawn | null>(null);
    const [held, setHeld] = useState<Chord | null>(null);

    useEffect(() => {
        const view = box.current!;
        let letGo: (() => void) | null = null, melted = 0, key = 0;
        const down = (event: PointerEvent) => {
            // (a second finger: it is not a press but a zoom)
            letGo?.();
            const chord = event.isPrimary && event.button === 0 ? chordAt(event.target) : null;
            if (!chord) return;
            clearTimeout(melted);
            const scale = Number(getComputedStyle(document.documentElement).getPropertyValue('--ui-scale') || 1);
            const at = chord.element.getBoundingClientRect(), width = Math.max(LEAST, at.width / scale + AROUND), height = Math.max(LEAST, at.height / scale + AROUND);
            setRing({ key: ++key, left: (at.left + at.width / 2) / scale - width / 2, top: (at.top + at.height / 2) / scale - height / 2, width, height, melting: false });

            const press = new AbortController(), heard = { capture: true, signal: press.signal };
            const closed = setTimeout(() => {
                letGo!();
                // (the finger is still down: its going up is no tap)
                swallowPress();
                sound(chord);
                setHeld(chord);
            }, CLOSES);
            letGo = () => {
                letGo = null;
                press.abort();
                clearTimeout(closed);
                setRing(ring => ring && { ...ring, melting: true });
                melted = window.setTimeout(() => setRing(null), MELTS);
            };
            const over = () => letGo?.();
            addEventListener('pointerup', over, heard);
            addEventListener('pointercancel', over, heard);
            addEventListener('scroll', over, heard);
            // (the window's own: an element's does not come up to it)
            addEventListener('blur', over, { signal: press.signal });
            addEventListener('pointermove', moved => {
                if (Math.hypot(moved.clientX - event.clientX, moved.clientY - event.clientY) > STILL) over();
            }, heard);
        };
        // (a finger held long asks a phone for its own menu)
        const menu = (event: MouseEvent) => {
            if ((event as PointerEvent).pointerType === 'touch' && chordAt(event.target)) event.preventDefault();
        };
        view.addEventListener('pointerdown', down);
        view.addEventListener('contextmenu', menu);
        return () => {
            letGo?.();
            clearTimeout(melted);
            view.removeEventListener('pointerdown', down);
            view.removeEventListener('contextmenu', menu);
        };
    }, [box]);

    const close = useCallback(() => setHeld(null), []);
    return (
        <>
            {ring && createPortal(<Ring key={ring.key} drawn={ring} />, document.getElementById('root')!)}
            <Popover anchor={held?.element ?? null} onClose={close} width={300} label={held?.name}>{held && <Fingerings chord={held} />}</Popover>
        </>
    );
}

function Ring({ drawn: { left, top, width, height, melting } }: { drawn: Drawn }) {
    const line = { x: 4, y: 4, width: width - 8, height: height - 8, rx: (height - 8) / 2, pathLength: 100 };
    return (
        <svg className={melting ? 'held-ring melting' : 'held-ring'} style={{ left, top, '--closes': `${CLOSES}ms`, '--melts': `${MELTS}ms` } as React.CSSProperties} width={width} height={height} aria-hidden="true">
            <rect {...line} />
            <rect className="come" {...line} />
        </svg>
    );
}

function Fingerings({ chord }: { chord: Chord }) {
    const { t } = useTranslation();
    const [pictures, setPictures] = useState<string[] | 'failed' | null>(null);
    useEffect(() => {
        let gone = false;
        const { root, fingering } = chordDataParser.getNotes(chord.data)!;
        setPictures(null);
        fingerings(root, fingering).then(found => !gone && setPictures(found)).catch(() => !gone && setPictures('failed'));
        return () => {
            gone = true;
        };
    }, [chord]);
    return (
        <div className="held-chord">
            <header>
                <b>{chord.name}</b>
                <button type="button" className="tool" aria-label={t('chords.fingerings.again')} title={t('chords.fingerings.again')} onClick={() => sound(chord)}><Icon name="vol" /></button>
            </header>
            {pictures === null ? <p>{t('common.loading')}</p>
                : pictures === 'failed' ? <p>{t('chords.fingerings.failed')}</p>
                : pictures.length === 0 ? <p>{t('chords.fingerings.none')}</p>
                : <div className="held-shapes">{pictures.map((picture, i) => <img key={i} src={picture} alt="" />)}</div>}
        </div>
    );
}
