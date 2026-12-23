// The mixing graph: one strip per channel, the music's two decks with the tempo's stretcher, the master.
//
//                      ┌─ deck 0 bus ─┬─ dry ─────────────────────────────┐
//   music strips ──────┤              └─ to the stretcher ─► gate ────────┼─► master ─► limiter ─► destination
//   (a chain per deck) └─ deck 1 bus ─┴─ (the same two)                   │
//                                                     lane strips ────────┘
//
// A deck is one stream of music with one way out: untouched ("dry"), or through the stretcher. There are two so that
// the music can move from one way out to the other without stopping: the new stream starts on the other deck, ahead
// by the stretcher's delay, and the two are cross-faded when the new one is heard. Every music strip therefore has two
// identical chains (a fader each), one per deck, moved together. Scheduled sounds (lanes) join after the stretcher:
// they are never stretched.
//
// The stretcher is two, alike: one moves the pitch with the key, the other keeps it, for what has no key (the drums). A
// deck has a bus for each, and both ways out of each bus open and close together.
//
// The limiter only holds what would be louder than the output can be: rows may be turned up past their normal level.

import type { Shifter } from './shifter';

const SMOOTH = 0.012;           // time constant of every level move, seconds

export type Route = 'dry' | 'stretch';
export type StripKind = 'music' | 'lane';

export interface ChannelState {
    gain: number;
    muted: boolean;
}

/** One signal chain of a strip: input → fader → output. */
class Chain {
    readonly input: GainNode;
    readonly fader: GainNode;

    constructor(private readonly context: BaseAudioContext, output: AudioNode) {
        this.input = context.createGain();
        this.fader = context.createGain();
        this.input.connect(this.fader);
        this.fader.connect(output);
    }

    setLevel(value: number, smooth = SMOOTH): void {
        this.fader.gain.setTargetAtTime(value, this.context.currentTime, smooth);
    }

    dispose(): void {
        this.input.disconnect();
        this.fader.disconnect();
    }
}

/**
 * One mixer channel. Read and write its properties; every change is smoothed.
 *
 *   gain    0…4      fader
 *   muted   boolean
 */
export class ChannelStrip {
    state: ChannelState = { gain: 1, muted: false };
    /** set by the graph: not muted, and in use */
    audible = true;
    readonly chains: Chain[];

    constructor(private readonly graph: Graph, readonly name: string, readonly kind: StripKind, unpitched: boolean) {
        this.chains = kind === 'music'
            ? graph.decks.map(deck => new Chain(graph.context, deck.buses[unpitched ? 1 : 0]!))
            : [new Chain(graph.context, graph.master)];
    }

    /** Where sounds for this channel are connected (a lane's one chain; a music strip's chain for deck 0). */
    get input(): GainNode {
        return this.chains[0]!.input;
    }

    /** A music strip's input for a deck. */
    inputOf(deck: number): GainNode {
        return this.chains[deck]!.input;
    }

    get gain(): number {
        return this.state.gain;
    }

    set gain(value: number) {
        if (!(value >= 0 && value <= 4)) throw new RangeError(`gain must be 0…4, got ${value}`);
        this.state.gain = value;
        this.applyLevel();
        this.changed();
    }

    /** To a gain gently, over about so many seconds. */
    glide(value: number, seconds: number): void {
        this.state.gain = value;
        if (this.audible) for (const chain of this.chains) chain.setLevel(value, seconds / 3);
    }

    get muted(): boolean {
        return this.state.muted;
    }

    set muted(value: boolean) {
        this.state.muted = value;
        this.graph.updateAudibility();
    }

    setAudible(audible: boolean): void {
        if (audible === this.audible) return;
        this.audible = audible;
        this.applyLevel();
        this.changed();
    }

    private applyLevel(): void {
        for (const chain of this.chains) chain.setLevel(this.audible ? this.state.gain : 0);
    }

    private changed(): void {
        if (this.kind === 'music') this.graph.onMusicChange();
    }

    dispose(): void {
        for (const chain of this.chains) chain.dispose();
    }
}

export interface Deck {
    /** of the music with a key; of what has none */
    buses: GainNode[];
    /** every bus's */
    sends: Record<Route, GainNode[]>;
}

export class Graph {
    readonly strips = new Map<string, ChannelStrip>();
    readonly master: GainNode;
    private readonly limiter: DynamicsCompressorNode;
    /** the gain after the stretcher (used to silence its output at a cut) */
    readonly gate: GainNode;
    readonly decks: Deck[] = [];
    /** which music strips are in use; set by the player */
    active: (name: string) => boolean = () => true;
    /** called when the sound of the music changes by the mixer */
    onMusicChange: () => void = () => {};

    /** `shifters`: the one that moves the pitch, the one that keeps it. */
    constructor(readonly context: BaseAudioContext, shifters: readonly Shifter[]) {
        this.master = context.createGain();
        this.limiter = new DynamicsCompressorNode(context, { threshold: -1, knee: 0, ratio: 20, attack: 0.001, release: 0.1 });
        this.master.connect(this.limiter);
        this.limiter.connect(context.destination);
        this.gate = context.createGain();
        for (const shifter of shifters) shifter.node.connect(this.gate);
        this.gate.connect(this.master);
        for (let d = 0; d < 2; d++) {
            const deck: Deck = { buses: [], sends: { dry: [], stretch: [] } };
            for (const shifter of shifters) {
                const bus = context.createGain(), dry = context.createGain(), stretch = context.createGain();
                bus.connect(dry);
                dry.connect(this.master);
                bus.connect(stretch);
                stretch.connect(shifter.node);
                dry.gain.value = 0;
                stretch.gain.value = 0;
                deck.buses.push(bus);
                deck.sends.dry.push(dry);
                deck.sends.stretch.push(stretch);
            }
            this.decks.push(deck);
        }
    }

    addStrip(name: string, kind: StripKind, unpitched = false): ChannelStrip {
        if (this.strips.has(name)) throw new Error(`channel "${name}" already exists`);
        const strip = new ChannelStrip(this, name, kind, unpitched);
        this.strips.set(name, strip);
        return strip;
    }

    removeStrip(name: string): void {
        const strip = this.strips.get(name);
        if (!strip) throw new Error(`no channel "${name}"`);
        strip.dispose();
        this.strips.delete(name);
        this.updateAudibility();
    }

    /** Which channels in use sound: those not muted. */
    updateAudibility(): void {
        for (const s of this.strips.values()) if (s.kind === 'lane' || this.active(s.name)) s.setAudible(!s.state.muted);
    }

    dispose(): void {
        for (const strip of this.strips.values()) strip.dispose();
        this.strips.clear();
        this.master.disconnect();
        this.limiter.disconnect();
        this.gate.disconnect();
        for (const deck of this.decks) {
            for (const node of [...deck.buses, ...deck.sends.dry, ...deck.sends.stretch]) node.disconnect();
        }
    }
}
