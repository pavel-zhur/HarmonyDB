// What the player lights in a rendered sheet, at a time: a word from its time until its end, or, without an end, until
// the next word; a word sung in syllables, each syllable in its own time.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { NodeChord, NodeHtml, NodeText, RepresentationSettings, type NodeBase } from '../lib/representations';

// a browser's highlights and ranges, as far as the lighting uses them: a range is a piece of one node's text
class TextRange {
    node: Node | null = null;
    start = 0;
    end = 0;
    selectNodeContents(node: Node) { this.node = node; this.start = 0; this.end = (node.textContent ?? '').length; }
    setStart(node: Node, offset: number) { this.node = node; this.start = offset; }
    setEnd(_node: Node, offset: number) { this.end = offset; }
    get collapsed() { return this.start === this.end; }
    toString() { return (this.node?.textContent ?? '').slice(this.start, this.end); }
}

const { document, Node: DomNode, Element: DomElement } = parseHTML('<!doctype html><html><body></body></html>');
const highlights = new Map<string, { ranges: TextRange[] }>();
Object.assign(document, { createRange: () => new TextRange() });
Object.assign(globalThis, {
    document, Node: DomNode, Element: DomElement,
    CSS: { highlights },
    Highlight: class { ranges: TextRange[]; constructor(...ranges: TextRange[]) { this.ranges = ranges; } },
});
const { SheetLight } = await import('./time');

const text = (value: string, time: number | null = null, end: number | null = null) => new NodeText(value, time, end);
const chord = (value: string, time: number) => new NodeChord({ children: [new NodeText(value).asChild()], time });

/** The sheet drawn on a page, and what is lit of its words at a time. */
function page(...nodes: NodeBase[]): (seconds: number | null) => string | null {
    const box = document.createElement('div');
    box.innerHTML = new NodeHtml({ name: 'pre', children: nodes.map(x => x.asChild()) }).asHtml(new RepresentationSettings());
    const light = new SheetLight(box as unknown as HTMLElement);
    return seconds => {
        light.set(seconds);
        return highlights.get('sung')?.ranges.map(x => x.toString()).join('') ?? null;
    };
}

describe('SheetLight', () => {
    it('lights a word without an end until the next word', () => {
        const at = page(text('love ', 1), text('you', 3));
        assert.equal(at(0.5), null);
        assert.equal(at(1), 'love ');
        assert.equal(at(2.9), 'love ');
        assert.equal(at(3), 'you');
        assert.equal(at(100), 'you');
    });

    it('lights a word with an end until its end, then nothing until the next word', () => {
        const at = page(text('love', 1, 1.5), text(' '), text('you', 3, 3.4));
        assert.equal(at(1.2), 'love');
        assert.equal(at(1.5), null);
        assert.equal(at(2.9), null);
        assert.equal(at(3.1), 'you');
        assert.equal(at(3.4), null);
    });

    it('lights a word whose end is its time never', () => {
        const at = page(text('love ', 1), text('you', 3, 3));
        assert.equal(at(2), 'love ');
        assert.equal(at(3), null);
        assert.equal(at(4), null);
    });

    it('lights the next word from its time, though the word before has not ended', () => {
        const at = page(text('love', 1, 3.5), text(' '), text('you', 3, 4));
        assert.equal(at(2), 'love');
        assert.equal(at(3.2), 'you');
        assert.equal(at(4), null);
    });

    it('lights a word sung in syllables syllable by syllable, also under a chord', () => {
        const at = page(text('  '), chord('C', 10.2), text('\n'),
            text('Su', 10, 10.2), text('per', 10.2, 10.5), text('man', 10.5, 11), text(' '), text('flies', 11.5));
        assert.equal(at(10.1), 'Su');
        assert.equal(at(10.3), 'per');
        assert.equal(at(10.7), 'man');
        assert.equal(at(11.2), null);
        assert.equal(at(12), 'flies');
    });

    it('lights the rest of a syllable a chord cut off with it', () => {
        const at = page(text('   '), chord('C', 10.2), text('\n'), text('Su', 10, 10.2), text('per', 10.2, 10.5), text('man', 10.5, 11));
        assert.equal(at(10.3), 'per');
        assert.equal(at(10.6), 'man');
    });
});
