// A song's text with chords as plain text, in the key and with the signs the page shows: the chords in a line over the
// words, or among them in brackets (ChordPro). Its words with their times (LRC). Its iReal Pro chart, a file the app opens.

import type { NodeHtml, RepresentationSettings, Schemas } from '../shelf.ts';
import { linesOf } from './lines.ts';

/** Our name at the end of the text, with the song's address. */
const OURS = 'True Chords by HarmonyDB';

/** `over`: over the words that follow it; else in the row with them. */
type Piece = { text: string } | { chord: string; over: boolean };
/** A line of the text; `title`: it is a part's name; `mark`: the key, the meter, the tempo. */
interface Line { pieces: Piece[]; title: boolean; mark: boolean }

function read(sheet: NodeHtml, settings: RepresentationSettings): Line[] {
    return linesOf(sheet.asHtml(settings.with({ showDegrees: false, chordSuperscripts: false }))).map(({ parts }) => ({
        pieces: parts.flatMap((part): Piece[] => (
            part.is === 'chord' ? [{ chord: part.name.map(({ text }) => text).join('').trim(), over: part.over }]
                : part.is === 'text' ? [{ text: part.text.replace(/\s/g, ' ') }] : [])),
        title: parts.some(part => part.is === 'text' && part.bold) && !parts.some(part => part.is === 'chord'),
        mark: parts.some(part => part.is === 'sign' || part.is === 'meter' || part.is === 'said'),
    }));
}

const wordsOf = (line: Line) => line.pieces.map(piece => ('text' in piece ? piece.text : '')).join('');

export function plainText(sheet: NodeHtml, settings: RepresentationSettings, title: string, artists: string, about: string): string {
    const written = read(sheet, settings).filter(line => !line.mark).flatMap(line => {
        let chords = '', words = '';
        for (const piece of line.pieces) {
            if ('text' in piece) words += piece.text;
            else if (!piece.over) words += piece.chord;
            else {
                // a chord that has no room over its word moves right, a space after the one before
                chords = chords.padEnd(words.length);
                if (chords && !chords.endsWith(' ')) chords += ' ';
                chords += piece.chord;
            }
        }
        return chords && words.trim() ? [chords, words.trimEnd()] : [(chords || words).trimEnd()];
    });
    return `${title}\n${artists}\n${about}\n\n${written.join('\n').trim()}\n`;
}

/** The same as a file: with our name and the song's address at its end. */
export function textFile(text: string, link: string): string {
    return `${text}\n${OURS}\n${link}\n`;
}

export function chordPro(sheet: NodeHtml, settings: RepresentationSettings, { title, artists, key, capo, meter, tempo, link }: {
    title: string; artists: readonly string[]; key: string | null; capo: number; meter: string | null; tempo: number | null; link: string;
}): string {
    const about: [string, string | number | null][] = [['title', title], ...artists.map(artist => ['artist', artist] as [string, string]), ['key', key], ['capo', capo || null], ['time', meter], ['tempo', tempo && Math.round(tempo)]];
    const lines = read(sheet, settings).filter(line => !line.mark).map(line => (line.title
        ? `{comment: ${wordsOf(line).trim()}}`
        : line.pieces.map(piece => ('text' in piece ? piece.text : `[${piece.chord}]`)).join('').trimEnd()));
    return `${about.filter(([, value]) => value !== null).map(([name, value]) => `{${name}: ${value}}`).join('\n')}\n\n${lines.join('\n').trim()}\n\n{comment: ${OURS}, ${link}}\n`;
}

export function lrc(words: Schemas['SourceV2Lyrics'], title: string, artists: string): string {
    const at = (seconds: number) => {
        const hundredths = Math.round(seconds * 100), two = (value: number) => String(value).padStart(2, '0');
        return `[${two(Math.floor(hundredths / 6000))}:${two(Math.floor(hundredths / 100) % 60)}.${two(hundredths % 100)}]`;
    };
    return `[ti:${title}]\n[ar:${artists}]\n${words.lines.filter(line => line.start != null).map(line => at(line.start!) + line.text).join('\n')}\n`;
}

export function irealFile(link: string, title: string): string {
    const page = document.implementation.createHTMLDocument(title), chart = page.createElement('a');
    page.head.insertAdjacentHTML('afterbegin', '<meta charset="utf-8">');
    chart.href = link;
    chart.textContent = title;
    page.body.append(chart);
    return `<!DOCTYPE html>\n${page.documentElement.outerHTML}\n`;
}
