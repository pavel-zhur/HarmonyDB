// What the pictures (picture.ts) are drawn with: the site's light colours and its faces, text as outlines, a chord's name, the
// site's own name; and a picture made a PNG.

import { readFileSync } from 'node:fs';
import { parse, type Font } from 'opentype.js';
import { Resvg, initWasm } from '@resvg/resvg-wasm';
import resvg from '@resvg/resvg-wasm/index_bg.wasm?url&inline';
import plainLatin from '@fontsource/onest/files/onest-latin-500-normal.woff?inline';
import plainCyrillic from '@fontsource/onest/files/onest-cyrillic-500-normal.woff?inline';
import plainLatinMore from '@fontsource/onest/files/onest-latin-ext-500-normal.woff?inline';
import plainCyrillicMore from '@fontsource/onest/files/onest-cyrillic-ext-500-normal.woff?inline';
import chordLatin from '@fontsource/onest/files/onest-latin-600-normal.woff?inline';
import saidLatin from '@fontsource/piazzolla/files/piazzolla-latin-500-normal.woff?inline';
import saidCyrillic from '@fontsource/piazzolla/files/piazzolla-cyrillic-500-normal.woff?inline';
import saidLatinMore from '@fontsource/piazzolla/files/piazzolla-latin-ext-500-normal.woff?inline';
import saidCyrillicMore from '@fontsource/piazzolla/files/piazzolla-cyrillic-ext-500-normal.woff?inline';
import boldLatin from '@fontsource/piazzolla/files/piazzolla-latin-700-normal.woff?inline';
import boldCyrillic from '@fontsource/piazzolla/files/piazzolla-cyrillic-700-normal.woff?inline';
import smallLatin from '@fontsource/piazzolla/files/piazzolla-latin-500-italic.woff?inline';
import chordCyrillic from '@fontsource/onest/files/onest-cyrillic-600-normal.woff?inline';
import nameLatin from '@fontsource/piazzolla/files/piazzolla-latin-600-italic.woff?inline';
import type { NamePart } from '../src/song/lines.ts';
import musicSigns from './bravura.woff?inline';
import { pictureSize } from './page.ts';

export const { width: WIDTH, height: HEIGHT } = pictureSize;
export const EDGE = 60;
export const ROOM = WIDTH - 2 * EDGE;
export const color = { page: '#ffffff', ink: '#101936', quiet: '#59638a', chord: '#1a45c2', mark: '#cf3350', rule: '#c9d2ea', wash: '#f3f6fd', line: '#e4eafa', sung: '#bccaf0' };

const bytes = (address: string) => Buffer.from(address.slice(address.indexOf(',') + 1), 'base64');
await initWasm(bytes(resvg));
const header = `data:image/png;base64,${readFileSync(new URL('./header.png', import.meta.url)).toString('base64')}`;

/** A face in its files, each with letters of its own; a letter is taken from the first that has it. */
const face = (...files: string[]): Font[] => files.map(file => {
    const data = bytes(file);
    return parse(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer);
});
export const said = face(saidLatin, saidCyrillic, saidLatinMore, saidCyrillicMore);
export const bold = face(boldLatin, boldCyrillic, saidLatinMore, saidCyrillicMore);
export const plain = face(plainLatin, plainCyrillic, plainLatinMore, plainCyrillicMore);
export const chordFace = face(chordLatin, chordCyrillic);
export const nameFace = face(nameLatin);
export const sungFace = face(smallLatin);
/** The music signs (SMuFL): of the lead sheet's Bravura (the shelf's views/lead, its licence there) those that are drawn. */
export const music = face(musicSigns);

/** The text in runs of one file's letters. */
function runs(text: string, faces: Font[]): { font: Font; text: string }[] {
    const out: { font: Font; text: string }[] = [];
    for (const letter of text) {
        const font = faces.find(one => one.charToGlyphIndex(letter) > 0) ?? faces[0]!;
        if (out.at(-1)?.font === font) out.at(-1)!.text += letter;
        else out.push({ font, text: letter });
    }
    return out;
}
export const wide = (text: string, faces: Font[], size: number) => runs(text, faces).reduce((sum, run) => sum + run.font.getAdvanceWidth(run.text, size), 0);

/** The text's outlines, from `x`, on the line `y`. */
export function write(text: string, faces: Font[], size: number, x: number, y: number, fill: string): string {
    const outlines = runs(text, faces).map(run => {
        const outline = run.font.getPath(run.text, x, y, size).toPathData(2);
        x += run.font.getAdvanceWidth(run.text, size);
        return outline;
    });
    return `<path fill="${fill}" d="${outlines.join('')}"/>`;
}

/** The text cut to the room it has. */
export function cut(text: string, faces: Font[], size: number, room: number): string {
    if (wide(text, faces, size) <= room) return text;
    while (text && wide(`${text}…`, faces, size) > room) text = text.slice(0, -1);
    return `${text.trimEnd()}…`;
}

const SITE = 'True Chords', BY = 'by HarmonyDB';
/** How wide the site's name is, with its sign and whose it is. */
export const siteWide = (size: number) => size * 0.75 + wide(SITE, nameFace, size) + wide(BY, plain, size * 0.5);

/** The site's name as the header has it, its letters on the line `y`. */
export function siteName(size: number, x: number, y: number): string {
    return `<g transform="translate(${x} ${y - size * 0.86}) scale(${size * 1.05 / 24})" fill="none" stroke="${color.mark}" stroke-linecap="square">`
        + '<path d="M2 1v17M8 6v17" stroke-width="1.4"/><path d="M2 8.6l6-2.2M2 17.6l6-2.2" stroke-width="2.6"/></g>'
        + write(SITE, nameFace, size, x + size * 0.6, y, color.ink)
        + write(BY, plain, size * 0.5, x + size * 0.75 + wide(SITE, nameFace, size), y, color.quiet);
}

export const notes = (opacity: number) => `<image href="${header}" x="0" y="4" width="1216" height="62" opacity="${opacity}"/>`;

const SMALL = 0.75;
export const chordWide = (name: NamePart[], size: number) => name.reduce((sum, part) => sum + wide(part.text, chordFace, part.place === 'line' ? size : size * SMALL), 0);

/** A chord's name; the one that sounds on a plate. */
export function chord(name: NamePart[], size: number, x: number, y: number, sounds: boolean, ink = color.chord): string {
    const fill = sounds ? color.page : ink;
    const plate = sounds ? `<rect x="${x - size * 0.22}" y="${y - size * 0.98}" width="${chordWide(name, size) + size * 0.44}" height="${size * 1.32}" rx="${size * 0.25}" fill="${color.chord}"/>` : '';
    return plate + name.map(part => {
        const own = part.place === 'line' ? size : size * SMALL, at = y + size * { line: 0, sub: 0.19, sup: -0.38 }[part.place];
        // the band stops: a sign the face has not
        const drawn = part.text === '‖' ? `<path d="M${x + own * 0.1} ${at}v${-own * 0.7}m${own * 0.2} 0v${own * 0.7}" stroke="${fill}" stroke-width="${own * 0.08}"/>` : write(part.text, chordFace, own, x, at, fill);
        x += wide(part.text, chordFace, own);
        return drawn;
    }).join('');
}

export function png(inside: string): Uint8Array<ArrayBuffer> {
    const picture = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}"><rect width="100%" height="100%" fill="${color.page}"/>${inside}</svg>`);
    const image = picture.render();
    const data = new Uint8Array(image.asPng());
    // (they are the module's own memory, not the collector's)
    image.free();
    picture.free();
    return data;
}
