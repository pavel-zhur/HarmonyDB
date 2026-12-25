// Chords and keys written as text, named, drawn and read as the sheet does it under the settings of its view (view.tsx tells
// how each is called).

import { NodeChord, NodeHtml, NodeText, RepresentationSettings, SheetKey } from '../lib/representations';

/** A chord written as text, drawn as the sheet draws it under these settings (HTML: the name with its sub and sup). */
export function chordNameHtml(text: string, view: RepresentationSettings): string {
    return /<b class='chord'[^>]*>(.*)<\/b>/s.exec(drawn(text, view))?.[1] ?? '';
}

/** A sheet of the one chord: the same parsing, transposition, spelling and drawing as the sheet's. */
function drawn(text: string, view: RepresentationSettings): string {
    const sheet = new NodeHtml({ name: 'span', children: [new NodeChord({ children: [new NodeText(text).asChild()] }).asChild()] });
    return sheet.asHtml(view.with({ customAttributes: new Map(), showDegrees: false }));
}

/** A chord's data as the sheet writes it ("[!0!]m7"): what its sound and its fingerings are found by (chords/sound.ts). */
export function chordData(text: string, view: RepresentationSettings): string {
    const chord = drawn(text, view);
    return /chord-data='([^']*)'/.exec(chord)?.[1] ?? '';
}

/** A chord written as text, named as the sheet would write it under these settings (plain text). */
export function chordName(text: string, view: RepresentationSettings): string {
    return chordNameHtml(text, view.with({ chordSuperscripts: false }))
        .replace(/<[^>]+>/g, '')
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, '\'').replace(/&amp;/g, '&');
}

/** A key named as the chords are under these settings. */
export function keyName(key: { tonic: string; isMinor: boolean }, view: RepresentationSettings): string {
    return new SheetKey(key.tonic, key.isMinor).shown(view.with({ relativeTo: null })).name;
}
