// A chord held down: a ring comes around it, slowly, larger than the finger; once it has closed, the chord sounds and
// how it is taken opens (Taken.tsx). Let go sooner, the ring melts, and the press is the tap it would have been.
// The chords are found in the view by what they carry: the text's by the sheet's own attribute, the others' by data-chord
// (with data-shown, the name; data-pitches, the notes it sounds with there; data-sounds, the chord it is where the page
// names it behind a capo) and when they sound.

import { useCallback, useEffect, useState, type RefObject } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { chordDataParser } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/chords/analysis';
import { playChord } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/chords/sound';
import { swallowPress } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/kit/outside';
import { Popover } from '../shelf.ts';
import { AllTaken, TakenChord, type Held as Chord } from './Taken.tsx';
import type { Way } from './shapes.ts';
import type { OneView } from './views.ts';

/** How long until the ring closes, and how long it melts, ms (the ring's own time is in song.css, from here). */
const CLOSES = 900, MELTS = 150;
/** A finger that has gone this far is not holding, px. */
const STILL = 12;
/** The ring's least size, and its room around the chord, px. */
const LEAST = 84, AROUND = 44;

/** The views whose chords can be held. */
const HELD: ReadonlySet<string> = new Set<OneView>(['text', 'arrangement', 'time', 'grid', 'ireal', 'band']);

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
    const page = element.closest('[data-variant]');
    return {
        element, data, name, pitches: named.getAttribute('data-pitches')?.split(' ').map(Number) ?? null,
        sounds: named.getAttribute('data-sounds') ?? data,
        time: Number(named.getAttribute('data-at') ?? named.getAttribute('data-time') ?? named.getAttribute('data-t')),
        variant: page?.getAttribute('data-variant') ?? null, fingering: page?.getAttribute('data-fingering') ?? null,
    };
}

interface Drawn { key: number; left: number; top: number; width: number; height: number; melting: boolean }

/** Stands at the head of the view: all the song's chords are listed there when that is asked for. */
export function Held({ chordsId, view, box }: { chordsId: string; view: string; box: RefObject<HTMLElement | null> }) {
    const [ring, setRing] = useState<Drawn | null>(null);
    const [held, setHeld] = useState<Chord | null>(null);
    // the way chosen last, for the next chord; the one all the chords are listed in
    const [last, setLast] = useState<Way | null>(null), [listed, list] = useState<Way | null>(null);

    useEffect(() => {
        const page = box.current!;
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
                playChord(chord.data, chord.name, null, chord.pitches && Promise.resolve(chord.pitches));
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
        page.addEventListener('pointerdown', down);
        page.addEventListener('contextmenu', menu);
        return () => {
            letGo?.();
            clearTimeout(melted);
            page.removeEventListener('pointerdown', down);
            page.removeEventListener('contextmenu', menu);
        };
    }, [box]);

    /** The list opens above the chord held: the chord stays where it is seen. */
    const listAll = (way: Way | null) => {
        const top = () => held!.element.getBoundingClientRect().top, was = top();
        flushSync(() => list(way));
        scrollBy({ top: top() - was, behavior: 'instant' });
    };
    const close = useCallback(() => setHeld(null), []);
    return (
        <>
            {ring && createPortal(<Ring key={ring.key} drawn={ring} />, document.getElementById('root')!)}
            {listed && HELD.has(view) && <AllTaken chordsId={chordsId} way={listed} onClose={() => list(null)} />}
            <Popover anchor={held?.element ?? null} onClose={close} width={250} label={held?.name}>
                {held && <TakenChord held={held} chordsId={chordsId} last={last} onChoose={setLast} listed={listed} onList={listAll} />}
            </Popover>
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
