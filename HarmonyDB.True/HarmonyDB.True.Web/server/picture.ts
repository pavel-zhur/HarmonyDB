// The pictures a link to the site is shown with in a messenger (og:image): a song's — the top of its page as it plays, from its name
// down to the player: the beginning of its text with chords, the button and the song's sections —, and one for all the
// other pages, in each language: what a song is worked out from, Claude, what comes out, in the home page's drawings. 1200×630, drawn here as an SVG with its text as outlines, which resvg makes a PNG of. In the
// site's light colours and its faces (src/true.css, src/song/song.css); the notes over the top are the header's.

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
import { wordsOf } from '../src/html.ts';
import type { Pictured, SitePictured } from '../src/pictured.ts';
import type { LinePart, NamePart, SheetLine } from '../src/song/lines.ts';
import { pictureSize } from './page.ts';

const { width: WIDTH, height: HEIGHT } = pictureSize;
const EDGE = 60;
const ROOM = WIDTH - 2 * EDGE;
const color = { page: '#ffffff', ink: '#101936', quiet: '#59638a', chord: '#1a45c2', mark: '#cf3350', rule: '#c9d2ea', wash: '#f3f6fd', line: '#e4eafa', sung: '#bccaf0' };

const bytes = (address: string) => Buffer.from(address.slice(address.indexOf(',') + 1), 'base64');
await initWasm(bytes(resvg));
const header = `data:image/png;base64,${readFileSync(new URL('./header.png', import.meta.url)).toString('base64')}`;

/** A face in its files, each with letters of its own; a letter is taken from the first that has it. */
const face = (...files: string[]): Font[] => files.map(file => {
    const data = bytes(file);
    return parse(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer);
});
const said = face(saidLatin, saidCyrillic, saidLatinMore, saidCyrillicMore);
const bold = face(boldLatin, boldCyrillic, saidLatinMore, saidCyrillicMore);
const plain = face(plainLatin, plainCyrillic, plainLatinMore, plainCyrillicMore);
const chordFace = face(chordLatin, chordCyrillic);
const nameFace = face(nameLatin);
const sungFace = face(smallLatin);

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
const wide = (text: string, faces: Font[], size: number) => runs(text, faces).reduce((sum, run) => sum + run.font.getAdvanceWidth(run.text, size), 0);

/** The text's outlines, from `x`, on the line `y`. */
function write(text: string, faces: Font[], size: number, x: number, y: number, fill: string): string {
    const outlines = runs(text, faces).map(run => {
        const outline = run.font.getPath(run.text, x, y, size).toPathData(2);
        x += run.font.getAdvanceWidth(run.text, size);
        return outline;
    });
    return `<path fill="${fill}" d="${outlines.join('')}"/>`;
}

/** The text cut to the room it has. */
function cut(text: string, faces: Font[], size: number, room: number): string {
    if (wide(text, faces, size) <= room) return text;
    while (text && wide(`${text}…`, faces, size) > room) text = text.slice(0, -1);
    return `${text.trimEnd()}…`;
}

const SITE = 'True Chords', BY = 'by HarmonyDB';
/** How wide the site's name is, with its sign and whose it is. */
const siteWide = (size: number) => size * 0.75 + wide(SITE, nameFace, size) + wide(BY, plain, size * 0.5);

/** The site's name as the header has it, its letters on the line `y`. */
function siteName(size: number, x: number, y: number): string {
    return `<g transform="translate(${x} ${y - size * 0.86}) scale(${size * 1.05 / 24})" fill="none" stroke="${color.mark}" stroke-linecap="square">`
        + '<path d="M2 1v17M8 6v17" stroke-width="1.4"/><path d="M2 8.6l6-2.2M2 17.6l6-2.2" stroke-width="2.6"/></g>'
        + write(SITE, nameFace, size, x + size * 0.6, y, color.ink)
        + write(BY, plain, size * 0.5, x + size * 0.75 + wide(SITE, nameFace, size), y, color.quiet);
}

const notes = (opacity: number) => `<image href="${header}" x="0" y="4" width="1216" height="62" opacity="${opacity}"/>`;

// ---- the text with chords ----

/** What sounds in the picture: a chord, the word it falls on (its pieces), their line; and when. */
interface Sounding {
    line: SheetLine;
    chord: LinePart;
    word: Set<LinePart>;
    time: number;
}

/** The pieces of the word that stands right after this place of the line. */
function wordAt(line: SheetLine, place: number): Set<LinePart> {
    const word = new Set<LinePart>();
    const take = (from: number, step: number) => {
        for (let i = from; i >= 0 && i < line.parts.length; i += step) {
            const part = line.parts[i]!;
            if (part.is === 'chord' && part.over) continue;
            if (part.is !== 'text' || /\s/.test(part.text)) return;
            word.add(part);
        }
    };
    take(place + 1, 1);
    if (word.size) take(place - 1, -1);
    return word;
}

/** The chord to sound: one that falls on a word, in the middle of what is seen; where nothing is sung, any chord. */
function soundingIn(lines: SheetLine[]): Sounding | null {
    const all = lines.flatMap(line => line.parts.flatMap((chord, i) => chord.is === 'chord' && chord.time !== null
        ? [{ line, chord, word: chord.over ? wordAt(line, i) : new Set<LinePart>(), time: chord.time }] : []));
    const onWords = all.filter(one => one.word.size), some = onWords.length ? onWords : all;
    return some[Math.floor(some.length / 2)] ?? null;
}

const SMALL = 0.75;
/** How high the lines are, in the letters' size: as the sheet's styles have them (chords.css). */
const highOf = (line: SheetLine) => line.double ? 2.72 : line.parts.some(part => part.is === 'sign' || part.is === 'said') ? 2.5 : line.parts.length ? 1.57 : 0.9;
const chordWide = (name: NamePart[], size: number) => name.reduce((sum, part) => sum + wide(part.text, chordFace, part.place === 'line' ? size : size * SMALL), 0);

function chord(name: NamePart[], size: number, x: number, y: number, sounds: boolean): string {
    const fill = sounds ? color.page : color.chord;
    const plate = sounds ? `<rect x="${x - size * 0.22}" y="${y - size * 0.98}" width="${chordWide(name, size) + size * 0.44}" height="${size * 1.32}" rx="${size * 0.25}" fill="${color.chord}"/>` : '';
    return plate + name.map(part => {
        const own = part.place === 'line' ? size : size * SMALL, at = y + size * { line: 0, sub: 0.19, sup: -0.38 }[part.place];
        // the band stops: a sign the face has not
        const drawn = part.text === '‖' ? `<path d="M${x + own * 0.1} ${at}v${-own * 0.7}m${own * 0.2} 0v${own * 0.7}" stroke="${fill}" stroke-width="${own * 0.08}"/>` : write(part.text, chordFace, own, x, at, fill);
        x += wide(part.text, chordFace, own);
        return drawn;
    }).join('');
}

/** A line of the sheet from its left end and its top; and where it ends. */
function sheetLine(line: SheetLine, size: number, left: number, top: number, sounding: Sounding | null): { drawn: string; right: number } {
    const y = top + size * (line.double ? 2.3 : highOf(line) > 2 ? 1.6 : 1.1), marks = size * 1.2;
    let x = left, right = left, over = left, drawn = '';
    // what lights lies under all the letters
    let light = '';
    for (const part of line.parts) {
        if (part.is === 'text') {
            const faces = part.bold ? bold : said;
            if (sounding?.word.has(part)) light += `<rect x="${x}" y="${y - size * 0.92}" width="${wide(part.text, faces, size)}" height="${size * 1.26}" fill="${color.sung}"/>`;
            if (part.text.trim()) {
                drawn += write(part.text, faces, size, x, y, color.ink);
                right = Math.max(right, x + wide(part.text.trimEnd(), faces, size));
            }
            x += wide(part.text, faces, size);
        } else if (part.is === 'chord') {
            // over the words none lies on the one before it
            const at = part.over ? Math.max(x, over) : x, end = at + chordWide(part.name, size);
            drawn += chord(part.name, size, at, part.over ? y - size * 1.25 : y, part === sounding?.chord);
            right = Math.max(right, end);
            if (part.over) over = end + size * 0.4;
            else x = end + size * 0.3;
        } else if (part.is === 'sign') {
            const height = part.height * marks;
            drawn += `<svg x="${x}" y="${y - marks * 0.3 - height / 2}" width="${part.width * marks}" height="${height}" viewBox="${part.box}" color="${color.mark}" fill="${color.mark}" stroke="${color.mark}">${part.inside.replaceAll('currentColor', color.mark)}</svg>`;
            x += part.width * marks;
        } else if (part.is === 'meter') {
            part.numbers.forEach((number, i) => { drawn += write(number, bold, marks * 0.75, x, y + marks * (i ? 0.27 : -0.32), color.mark); });
            x += Math.max(...part.numbers.map(number => wide(number, bold, marks * 0.75)));
        } else {
            drawn += write(part.text, said, marks, x, y, color.mark);
            x += wide(part.text, said, marks);
        }
        right = Math.max(right, part.is === 'text' ? right : part.is === 'chord' ? right : x);
    }
    if (line === sounding?.line) light = `<rect x="${left - size * 0.4}" y="${line.double ? top + size * 0.1 : top}" width="${right - left + size * 0.8}" height="${size * (line.double ? 2.62 : highOf(line))}" rx="${size * 0.3}" fill="${color.line}"/>${light}`;
    return { drawn: light + drawn, right };
}

const isBlank = (line: SheetLine) => line.parts.every(part => part.is === 'text' && !part.text.trim());
const isHeading = (line: SheetLine) => !isBlank(line) && line.parts.every(part => part.is === 'text' && (part.bold || !part.text.trim()));
const isSung = (line: SheetLine) => line.parts.some(part => part.is === 'text' && !part.bold && part.text.trim());

/** The sheet's beginning in columns, whole lines in whole columns; and the lines that are seen. */
function columns(lines: SheetLine[], size: number, top: number, bottom: number, sounding: Sounding | null): { drawn: string; seen: SheetLine[] } {
    const seen: SheetLine[] = [];
    let drawn = '', left = EDGE, next = 0;
    while (next < lines.length) {
        while (next < lines.length && isBlank(lines[next]!)) next++;
        let y = top, end = next;
        while (end < lines.length && y + highOf(lines[end]!) * size <= bottom) y += highOf(lines[end++]!) * size;
        // a section's name stands with its first line
        while (end < lines.length && end > next && (isBlank(lines[end - 1]!) || isHeading(lines[end - 1]!))) end--;
        const column: string[] = [];
        let right = left;
        y = top;
        for (const line of lines.slice(next, end)) {
            const one = sheetLine(line, size, left, y, sounding);
            column.push(one.drawn);
            right = Math.max(right, one.right);
            y += highOf(line) * size;
        }
        if (end === next || (right > WIDTH - EDGE && left > EDGE)) break;
        drawn += column.join('');
        seen.push(...lines.slice(next, end));
        next = end;
        left = right + size * 2.6;
    }
    return { drawn, seen };
}

/** The largest letters in which this many sung lines are seen; else the smallest. */
const SUNG = 3, LARGEST = 28, SMALLEST = 17;

function sheet(lines: SheetLine[], top: number, bottom: number): { drawn: string; time: number } {
    for (let size = LARGEST; ; size--) {
        const { seen } = columns(lines, size, top, bottom, null);
        if (seen.filter(isSung).length < SUNG && size > SMALLEST) continue;
        const sounding = soundingIn(seen);
        return { drawn: columns(lines, size, top, bottom, sounding).drawn, time: sounding?.time ?? 0 };
    }
}

// ---- the player ----

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

function player({ sections, duration }: Pictured, time: number, top: number): string {
    const line = top + 18, size = 19, row = top + 92;
    const x = (seconds: number) => EDGE + seconds / duration * ROOM;
    const parts = duration ? sections.map(({ name, start, end }) => {
        const from = x(start), room = x(end) - from - 12, shown = cut(name, plain, size, room), now = time >= start && time < end;
        return `${now ? `<rect x="${from}" y="${line + 10}" width="${x(end) - from}" height="34" fill="${color.line}"/>` : ''}<path d="M${from} ${line + 10}v34" stroke="${color.rule}" stroke-width="2"/>${shown.length > 2 || shown === name ? write(shown, plain, size, from + 9, line + 34, now ? color.chord : color.quiet) : ''}`;
    }).join('') : '';
    const skip = (d: string, at: number) => `<path transform="translate(${at - 16} ${row - 16}) scale(1.35)" d="${d}" fill="none" stroke="${color.quiet}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>`;
    const clocks = `${clock(time)} / ${clock(duration)}`;
    return `<rect y="${top}" width="${WIDTH}" height="${HEIGHT - top}" fill="${color.page}"/><path d="M0 ${top}h${WIDTH}" stroke="${color.rule}" stroke-width="1.5"/>`
        + `<path d="M${EDGE} ${line}h${ROOM}" stroke="${color.rule}" stroke-width="4" stroke-linecap="round"/><path d="M${EDGE} ${line}H${duration ? x(time) : EDGE}" stroke="${color.chord}" stroke-width="5" stroke-linecap="round"/>${parts}`
        + skip('M18 6l-9 6 9 6zM6 6v12', EDGE + 16)
        + `<circle cx="${EDGE + 78}" cy="${row}" r="30" fill="${color.chord}"/><path d="M${EDGE + 71} ${row - 11}v22m14 0v-22" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`
        + skip('M6 6l9 6-9 6zM18 6v12', EDGE + 140)
        + (duration ? write(clocks, plain, 22, WIDTH - EDGE - wide(clocks, plain, 22), row + 8, color.quiet) : '');
}

// ---- the pictures ----

function png(inside: string): Uint8Array<ArrayBuffer> {
    const picture = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}"><rect width="100%" height="100%" fill="${color.page}"/>${inside}</svg>`);
    const image = picture.render();
    const data = new Uint8Array(image.asPng());
    // (they are the module's own memory, not the collector's)
    image.free();
    picture.free();
    return data;
}

export function songPicture(song: Pictured): Uint8Array<ArrayBuffer> {
    const SHEET = 212, PLAYER = 498;
    const site = 34, named = siteWide(site);
    let size = 76;
    while (size > 44 && wide(song.title, said, size) > ROOM) size -= 2;
    const { drawn, time } = sheet(song.lines, SHEET + 14, PLAYER - 6);
    return png(notes(0.3)
        + siteName(site, WIDTH - EDGE - named, 184)
        + write(cut(song.title, said, size, ROOM), said, size, EDGE - size * 0.03, 134, color.ink)
        + write(cut(song.artists.join(', '), plain, 30, ROOM - named - 30), plain, 30, EDGE, 184, color.quiet)
        + `<rect y="${SHEET}" width="${WIDTH}" height="${PLAYER - SHEET}" fill="${color.wash}"/><path d="M0 ${SHEET}h${WIDTH}" stroke="${color.rule}" stroke-width="1.5"/>`
        + drawn
        + player(song, time, PLAYER));
}

// ---- the site's own ----

/** The home page's drawings' styles (src/home.css), in the light colours. */
const drawingStyles = `<style>
.l-r,.l-r3,.l-q,.l-q1,.l-k,.l-k1,.l-k2,.l-c,.l-c1,.bx-o{fill:none}
.l-r,.l-r3{stroke:#dde3f3}.l-q,.l-q1{stroke:${color.quiet}}.l-k,.l-k1,.l-k2,.bx-o{stroke:${color.ink}}.l-c,.l-c1{stroke:${color.chord}}
.l-r,.l-k1,.bx-o{stroke-width:1}.l-q,.l-c1{stroke-width:1.5}.l-q1{stroke-width:.6}.l-k2{stroke-width:2}.l-k,.l-c{stroke-width:3}.l-r3{stroke-width:4}
.l-k,.l-c,.l-r3{stroke-linecap:round}.dots{stroke-dasharray:.1 6}
.f-k{fill:${color.ink}}.f-q{fill:${color.quiet}}.f-c{fill:${color.chord}}.bx{fill:#dde3f6}.bx-m{fill:#f7dde1}.bx-w{fill:${color.page};stroke:#dde3f3}
.wave{fill:none;stroke:${color.ink};stroke-width:1.6;stroke-linecap:round}
</style>`;

/** A drawing of the home page in its place, its words as outlines. */
function placed(drawing: string, x: number, y: number, width: number, height: number): string {
    const inside = drawing.replace(/<text([^>]*)>(.*?)<\/text>/gs, (_, tag: string, words: string) => {
        const one = (name: string) => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1];
        const classes = one('class')?.split(' ') ?? [], text = wordsOf(words), sung = classes.includes('t-s');
        const faces = sung ? sungFace : chordFace, size = sung ? 10 : classes.includes('t-7') ? 7.2 : 8.5;
        const fill = sung || classes.includes('t-k') ? color.ink : classes.includes('t-q') ? color.quiet : classes.includes('t-m') ? color.mark : classes.includes('t-p') ? color.page : color.chord;
        return write(text, faces, size, Number(one('x')) - (one('text-anchor') === 'middle' ? wide(text, faces, size) / 2 : 0), Number(one('y')), fill);
    });
    return inside.replace('<svg ', `<svg x="${x}" y="${y}" width="${width}" height="${height}" `);
}

/** Claude's logo, 24×24. */
const CLAUDE = 'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z';

export function sitePicture({ says, taken, made }: SitePictured): Uint8Array<ArrayBuffer> {
    const TOP = 214, TALL = 384, BOX = 412, MIDDLE = TOP + TALL / 2, RIGHT = WIDTH - 40 - BOX;
    const box = (x: number) => `<rect x="${x}" y="${TOP}" width="${BOX}" height="${TALL}" rx="22" fill="${color.wash}"/>`;
    const arrow = (x: number) => `<path d="M${x} ${MIDDLE}h42m-13 -12l13 12l-13 12" fill="none" stroke="${color.ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
    const [wave = '', ...parts] = taken;
    let size = 46;
    while (wide(says, said, size) > WIDTH - 80) size--;
    return png(drawingStyles + notes(0.45)
        + siteName(56, 40, 122) + write(says, said, size, 40, 184, color.ink)
        // the recording, and under it what is read from it and found: two in a row
        + box(40) + placed(wave, 62, TOP + 18, BOX - 44, 42)
        + parts.map((one, i) => placed(one, 66 + (i % 2) * 192, TOP + 74 + Math.floor(i / 2) * 75, 168, 71)).join('')
        + arrow(472) + `<path transform="translate(${WIDTH / 2 - 64} ${MIDDLE - 64}) scale(${128 / 24})" d="${CLAUDE}" fill="#d97757"/>` + arrow(686)
        + box(RIGHT) + made.map((one, i) => {
            const x = RIGHT + 18 + (i % 2) * 192, y = TOP + 16 + Math.floor(i / 2) * 89;
            return `<rect x="${x}" y="${y}" width="184" height="84" rx="10" fill="${color.page}"/>${placed(one, x + 24, y + 6, 136, 72)}`;
        }).join(''));
}
