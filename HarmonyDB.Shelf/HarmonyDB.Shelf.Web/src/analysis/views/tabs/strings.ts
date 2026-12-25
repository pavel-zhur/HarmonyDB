// Where on the neck a part's notes are taken: a string and a fret for each, so that they are easy to play one after
// another. A note can be had at several places; what was told of it (by the score, or by the chord's shape at its time)
// is kept where it gives that very note.
//
//   taken(sounds, neck)            → each sound's place (null: the hands do not reach it), and how hard it all is
//   bestNeck(sounds, necks, …)     → of the tunings and capos it may be played with, the easiest
//   lowerNecks(kind, lowest)       → the tunings that reach a note below the usual ones
//
// Strings are counted from the lowest, 0; frets from the capo. The way is found over the whole part (a beam search):
// each moment's places with the hand where the moments before have left it.

export interface Place { string: number; fret: number }

/** `at`, `until`: quarters from the start. `told`: where the score says it is taken; `shape`: the chord's at its time, the fret of each string from the nut (-1: not played). */
export interface Sound { at: number; until: number; pitch: number; told?: Place; shape?: readonly number[] | null }

/** The open strings from the lowest, MIDI, without the capo. `stated`: by the score or the arrangement. */
export interface Neck { strings: readonly number[]; capo: number; stated: boolean }

export type Kind = 'guitar' | 'bass';
export const GUITAR = [40, 45, 50, 55, 59, 64], BASS = [28, 33, 38, 43];

const LAST_FRET = 22, HAND = 3, WIDEST = 5, EPS = 1e-4;
/** What each thing costs, against moving the hand by a fret or two. */
const COST = { lost: 4, position: 0.07, stretch: 0.8, tooWide: 3, finger: 2.5, fretted: 0.12, openAbove: 0.3, gap: 0.15, shape: 0.6, told: 20, move: 0.4, fret: 0.25, string: 0.04, released: 0.8, unstated: 3 };

interface Held extends Place { until: number }
interface State { cost: number; hand: number; held: Held[]; before: State | null; places: (Place | null)[]; string: number }

/** The ways to take these notes at once (from the lowest), each on a string of its own, the higher the note the higher the string. */
function waysOf(pitches: readonly number[], neck: Neck, busy: readonly Held[]): Place[][] {
    const ways: Place[][] = [], last = LAST_FRET - neck.capo;
    const go = (i: number, from: number, way: Place[], low: number, high: number) => {
        if (i === pitches.length) { ways.push(way); return; }
        for (let string = from; string <= neck.strings.length - (pitches.length - i); string++) {
            const fret = pitches[i]! - neck.strings[string]! - neck.capo;
            if (fret < 0 || fret > last || busy.some(one => one.string === string)) continue;
            const lowest = fret ? Math.min(low, fret) : low, highest = fret ? Math.max(high, fret) : high;
            if (highest - lowest > WIDEST) continue;
            go(i + 1, string + 1, [...way, { string, fret }], lowest, highest);
        }
    };
    const fretted = busy.filter(one => one.fret).map(one => one.fret);
    go(0, 0, [], Math.min(99, ...fretted), Math.max(0, ...fretted));
    return ways;
}

/** The notes left when some must go: those an octave from another first, the outer ones last. */
function fewer(pitches: readonly number[]): number[] {
    const inner = pitches.map((_, i) => i).filter(i => i > 0 && i < pitches.length - 1);
    const doubled = inner.find(i => pitches.some((other, j) => j !== i && (other - pitches[i]!) % 12 === 0));
    const gone = doubled ?? inner[Math.floor(inner.length / 2)] ?? 0;
    return pitches.filter((_, i) => i !== gone);
}

/** How hard a hand's grip is by itself. */
function gripCost(places: readonly Place[], held: readonly Held[]): number {
    const fretted = [...places, ...held].filter(one => one.fret).map(one => one.fret);
    if (!fretted.length) return 0;
    const low = Math.min(...fretted), wide = Math.max(...fretted) - low;
    const barred = fretted.filter(fret => fret === low).length;
    const opens = places.filter(one => !one.fret).length, open = [...places, ...held].some(one => !one.fret);
    const fingers = fretted.length - (barred > 1 && !open ? barred - 1 : 0);
    const strings = [...places].map(one => one.string);
    const gaps = places.length > 2 ? Math.max(...strings) - Math.min(...strings) + 1 - places.length : 0;
    return low * COST.position + Math.max(0, wide - HAND) * COST.stretch * (low < 5 ? 1 : 0.6) + (wide > HAND + 1 ? COST.tooWide : 0) + Math.max(0, fingers - 4) * COST.finger + gaps * COST.gap
        + (fingers + (low > 5 ? opens * COST.openAbove / COST.fretted : 0)) * COST.fretted;
}

const same = (one: Place, other: Place) => one.string === other.string && one.fret === other.fret;

export function taken(sounds: readonly Sound[], neck: Neck, beam = 24): { places: (Place | null)[]; cost: number } {
    // the moments: the sounds that begin together
    const moments: { at: number; sounds: number[] }[] = [];
    sounds.map((_, i) => i).sort((a, b) => sounds[a]!.at - sounds[b]!.at).forEach(i => {
        const last = moments.at(-1);
        if (last && sounds[i]!.at - last.at < EPS) last.sounds.push(i);
        else moments.push({ at: sounds[i]!.at, sounds: [i] });
    });

    let states: State[] = [{ cost: 0, hand: 1, held: [], before: null, places: [], string: -1 }], earlier = 0;
    for (const { at, sounds: now } of moments) {
        const pitches = [...new Set(now.map(i => sounds[i]!.pitch))].sort((a, b) => a - b);
        const until = new Map(pitches.map(pitch => [pitch, Math.max(...now.filter(i => sounds[i]!.pitch === pitch).map(i => sounds[i]!.until))]));
        const about = new Map(pitches.map(pitch => [pitch, now.map(i => sounds[i]!).filter(one => one.pitch === pitch)]));
        const urgent = Math.min(1, Math.max(0.25, 0.5 / Math.max(EPS, at - earlier)));
        const next = new Map<string, State>();
        for (const state of states) {
            let held = state.held.filter(one => one.until > at + EPS), released = 0;
            // (a note struck again on its own string ends the one held there)
            held = held.filter(one => !pitches.includes(neck.strings[one.string]! + neck.capo + one.fret));
            let left = pitches, ways = waysOf(left, neck, held);
            while (!ways.length && held.length) {
                held = held.slice(1);
                released++;
                ways = waysOf(left, neck, held);
            }
            while (!ways.length && left.length) ways = waysOf(left = fewer(left), neck, held);
            for (const way of ways) {
                let cost = state.cost + gripCost(way, held) + released * COST.released + (pitches.length - left.length) * COST.lost;
                way.forEach((place, i) => {
                    for (const sound of about.get(left[i]!)!) {
                        if (sound.told && same(sound.told, place)) cost -= COST.told;
                        if (sound.shape && sound.shape[place.string] === place.fret + neck.capo) cost -= COST.shape;
                    }
                });
                const fretted = [...way, ...held].filter(one => one.fret).map(one => one.fret);
                let hand = state.hand;
                if (fretted.length) {
                    const low = Math.min(...fretted), high = Math.max(...fretted);
                    hand = Math.max(1, Math.min(low, Math.max(hand, high - HAND)));
                    if (hand !== state.hand) cost += (COST.move + COST.fret * Math.abs(hand - state.hand)) * urgent;
                }
                const string = way.length === 1 ? way[0]!.string : -1;
                if (string >= 0 && state.string >= 0) cost += COST.string * Math.abs(string - state.string);
                const holding = [...held, ...way.map((place, i) => ({ ...place, until: until.get(left[i]!)! }))];
                const key = `${hand} ${holding.map(one => `${one.string}.${one.fret}`).sort().join(' ')}`;
                if ((next.get(key)?.cost ?? Infinity) <= cost) continue;
                next.set(key, { cost, hand, held: holding, before: state, string, places: now.map(i => way[left.indexOf(sounds[i]!.pitch)] ?? null) });
            }
        }
        states = [...next.values()].sort((a, b) => a.cost - b.cost).slice(0, beam);
        earlier = at;
    }

    const places: (Place | null)[] = sounds.map(() => null);
    let state: State | null = states[0]!;
    const { cost } = state;
    for (let m = moments.length - 1; m >= 0; m--, state = state!.before) moments[m]!.sounds.forEach((sound, i) => { places[sound] = state!.places[i]!; });
    return { places, cost };
}

/** Tunings that reach the lowest note, when the usual one does not: a lowered lowest string, all of them lowered, one string more. */
export function lowerNecks(kind: Kind, lowest: number): number[][] {
    const usual = kind === 'guitar' ? GUITAR : BASS;
    if (lowest >= usual[0]!) return [];
    const down = (by: number, first = 0) => usual.map((open, i) => open - by - (i ? 0 : first));
    const ways = kind === 'guitar'
        ? [down(0, 2), down(1), down(2), down(1, 2), down(2, 2), down(4), down(4, 2), down(5), [35, ...GUITAR], [33, ...GUITAR]]
        : [down(0, 2), down(1), down(2), down(1, 2), down(2, 2), [23, ...BASS], [22, 27, 32, 37, 42], [21, 26, 31, 36, 41]];
    return ways.filter(strings => strings[0]! <= lowest);
}

/** The easiest of the necks for the part; one nobody stated has to be worth it. */
export function bestNeck(sounds: readonly Sound[], necks: readonly Neck[]): Neck {
    if (necks.length < 2) return necks[0]!;
    const costs = necks.map(neck => taken(sounds, neck, 5).cost + (neck.stated ? 0 : COST.unstated + sounds.length * 0.01));
    return necks[costs.indexOf(Math.min(...costs))]!;
}
