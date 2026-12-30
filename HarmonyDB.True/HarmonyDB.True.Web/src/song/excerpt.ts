// A few bars of a score as a score of their own: of all its parts, or of some.

import type { Score } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/data/analysis';

/** What <attributes> hold, in the order they are written. */
const ATTRIBUTES = ['divisions', 'key', 'time', 'staves', 'part-symbol', 'instruments', 'clef', 'staff-details', 'transpose'];

/** Bars `from`…`to`, counted from 1, of the parts named (none: of all); null: the score has no such bars, or not all of the parts. */
export function excerptOf(score: Score, from: number, to: number, wanted: string[]): Score | null {
    const doc = new DOMParser().parseFromString(score.musicXml, 'application/xml');
    const named = (name: string) => name.trim().toLowerCase();
    const names = new Set(wanted.map(named)), found = new Set<string>();
    for (const listed of names.size ? [...doc.querySelectorAll('part-list > score-part')] : []) {
        const name = named(listed.querySelector('part-name')?.textContent ?? '');
        if (names.has(name)) {
            found.add(name);
            continue;
        }
        [...doc.querySelectorAll('score-partwise > part')].find(one => one.id === listed.id)?.remove();
        listed.remove();
    }
    if (found.size < names.size) return null;
    if (names.size) doc.querySelectorAll('part-list > part-group').forEach(group => group.remove());

    const parts = [...doc.querySelectorAll('score-partwise > part')];
    if (!parts.length) return null;
    for (const written of parts) {
        const measures = [...written.children].filter(one => one.localName === 'measure');
        if (from < 1 || to < from || to > measures.length) return null;
        // what is in force where they begin: written before, or at the first one's beginning
        const inForce = new Map<string, Element>();
        const read = (attributes: Element) => [...attributes.children].forEach(one => inForce.set(`${one.localName} ${one.getAttribute('number') ?? ''}`, one));
        measures.slice(0, from - 1).forEach(measure => [...measure.children].filter(one => one.localName === 'attributes').forEach(read));
        const first = measures[from - 1]!;
        for (const one of [...first.children]) {
            if (one.localName === 'note' || one.localName === 'forward') break;
            if (one.localName !== 'attributes') continue;
            read(one);
            one.remove();
        }
        const attributes = doc.createElementNS(first.namespaceURI, 'attributes');
        attributes.append(...[...inForce.values()].sort((one, other) => ATTRIBUTES.indexOf(one.localName) - ATTRIBUTES.indexOf(other.localName)));
        first.prepend(attributes);
        measures.forEach((measure, i) => {
            if (i < from - 1 || i >= to) measure.remove();
        });
    }

    const times = score.times && { ...score.times, end: score.times.bars[to]?.beats[0] ?? score.times.end, bars: score.times.bars.slice(from - 1, to) };
    return { ...score, musicXml: new XMLSerializer().serializeToString(doc), times };
}
