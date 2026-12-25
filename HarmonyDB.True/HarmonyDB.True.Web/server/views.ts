// The beginning of a song's view in its picture: the timeline, the grid of bars, the iReal Pro and the band charts, what is
// told. As the page draws them (the shelf's analysis/views and analysis.css), larger. The staves are in staves.ts.
//
//   timeline(song, top, bottom) …   → what is drawn between the two, and the time that sounds in it

import type { Pictured } from '../src/pictured.ts';
import type { NamePart } from '../src/song/lines.ts';
import { wordsOf } from '../src/html.ts';
import { asRecorded, settingsOf } from '../src/song/shown.ts';
import { chordNameHtml } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/chords/names';
import type { Bar, Change } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/piece';
import { partName } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/piece';
import { bandChartOf } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/band';
import { marksOf, rowsOf, writtenBars } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/ireal';
import { passagesOf } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/passages';
import { slotsOf } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/slots';
import { EDGE, ROOM, bold, chord, chordFace, chordWide, color, cut, music, nameFace, plain, said, wide, write } from './drawing.ts';

/** What is drawn of a view, and the time that sounds in it, seconds. */
export interface Drawn { drawn: string; time: number }

const RIGHT = EDGE + ROOM;
const written = settingsOf(asRecorded);

/** A chord's name in its pieces, as the chord sheet writes it. */
export function nameParts(name: string): NamePart[] {
    return [...chordNameHtml(name, written).matchAll(/<(sub|sup)[^>]*>(.*?)<\/\1>|([^<]+)/gs)]
        .map(([, place, small, text]) => ({ text: wordsOf(small ?? text!), place: (place ?? 'line') as NamePart['place'] }));
}
const silence = (text: string): NamePart[] => [{ text, place: 'line' }];

const rect = (x: number, y: number, width: number, height: number, fill: string, round = 0) => `<rect x="${x}" y="${y}" width="${Math.max(0, width)}" height="${height}" rx="${round}" fill="${fill}"/>`;
const upright = (x: number, y: number, height: number, stroke: string, thick = 1.5) => `<path d="M${x} ${y}v${height}" stroke="${stroke}" stroke-width="${thick}"/>`;

/** A chord's name as large as the room lets it be. */
function fitted(name: NamePart[], size: number, x: number, y: number, room: number, sounds: boolean, ink = color.ink): string {
    return chord(name, Math.min(size, size * room / chordWide(name, size)), x, y, sounds, ink);
}

/** The bar that sounds: one in the middle of those seen, where a chord begins. */
function soundingAmong(bars: readonly Bar[]): Bar | null {
    const some = bars.filter(bar => bar.parts[0]?.[0]?.chord && Math.abs(bar.parts[0][0].chord.start - bar.start) < 0.05);
    const from = some.length ? some : bars;
    return from[Math.floor(from.length / 2)] ?? null;
}

const NOTES: Record<number, string> = { 2: '\u{ECA3}', 4: '\u{ECA5}', 8: '\u{ECA7}', 16: '\u{ECA9}' };

/** The key, the meter and the tempo, those that change there. */
function changed(change: Change, bar: Bar, size: number, x: number, y: number): { drawn: string; right: number } {
    const words = [change.key, change.timeSignature === 'free' ? null : change.timeSignature].filter(Boolean).join(' · ');
    let drawn = write(words, chordFace, size, x, y, color.mark);
    x += wide(words, chordFace, size);
    if (change.bpm !== undefined) {
        const unit = bar.tempo?.beatUnit, sign = NOTES[unit?.denominator ?? 4] ?? NOTES[4]!, tempo = `${unit?.dotted ? '.' : ''} = ${change.bpm}`;
        if (words) {
            drawn += write(' · ', chordFace, size, x, y, color.mark);
            x += wide(' · ', chordFace, size);
        }
        drawn += write(sign, music, size * 1.15, x, y, color.mark);
        x += wide(sign, music, size * 1.15);
        drawn += write(tempo, chordFace, size, x, y, color.mark);
        x += wide(tempo, chordFace, size);
    }
    return { drawn, right: x };
}

/** Two colours laid one over the other, the first as thick as told. */
function mixed(over: string, share: number, under: string): string {
    const part = (hex: string, i: number) => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
    return `#${[0, 1, 2].map(i => Math.round(part(over, i) * share + part(under, i) * (1 - share)).toString(16).padStart(2, '0')).join('')}`;
}
const GREEN = '#1f7a45', BLOCK = '#e6ecfb', NOW = '#d3dffd';
const partColor = (label: string | null | undefined) => label === 'verse' ? color.chord : label === 'chorus' ? color.mark : label === 'bridge' ? GREEN : color.quiet;

// ---- the timeline ----

/** The longest a row is, seconds. */
const ROW = 20;

export function timeline({ piece }: Pictured, top: number, bottom: number): Drawn {
    const ROWS = 2, SECTIONS = 28, RULER = 26, CHORDS = 58, tall = (bottom - top) / ROWS;
    const length = piece.duration / Math.max(1, piece.bars.length), count = [8, 4, 2].find(n => n * length <= ROW) ?? 1;
    const rows = Array.from({ length: ROWS }, (_, r) => piece.bars.slice(r * count, (r + 1) * count)).filter(row => row.length);
    const longest = Math.max(...rows.map(row => row.at(-1)!.end - row[0]!.start));
    const now = soundingAmong(rows.flat()), time = now?.start ?? 0;
    const drawn = rows.map((row, r) => {
        const from = row[0]!.start, to = row.at(-1)!.end, y = top + r * tall + 6, x = (at: number) => EDGE + (at - from) / longest * ROOM;
        const here = <T extends { start: number; end: number }>(all: readonly T[]) => all.filter(one => one.start < to - 0.01 && one.end > from + 0.01)
            .map(one => ({ one, left: x(Math.max(one.start, from)), room: x(Math.min(one.end, to)) - x(Math.max(one.start, from)) - 3 }));
        const chords = y + SECTIONS + RULER;
        return here(piece.sections).map(({ one, left, room }) => rect(left, y, room, SECTIONS - 4, mixed(partColor(one.label), 0.18, color.page), 5)
            + (room > 40 ? write(cut(one.name, plain, 17, room - 16), plain, 17, left + 9, y + 18, color.ink) : '')).join('')
            + row.map(bar => upright(x(bar.start), y + SECTIONS, RULER + CHORDS, color.rule) + write(String(bar.number), plain, 14, x(bar.start) + 6, y + SECTIONS + 16, color.quiet)).join('')
            + here(piece.chords).map(({ one, left, room }) => {
                const sounds = time >= one.start && time < one.end;
                const name = one.name ? nameParts(one.name) : silence(one.kind === 'stop' ? '‖' : 'N.C.');
                // (one too short for a name that can be read has none)
                return rect(left + 1, chords, room, CHORDS - 6, sounds ? color.chord : BLOCK, 8)
                    + (room - 16 < chordWide(name, 11) ? '' : fitted(name, 25, left + 11, chords + 35, room - 16, false, sounds ? color.page : one.name ? color.ink : color.quiet));
            }).join('')
            + (time >= from && time < to ? upright(x(time), y, SECTIONS + RULER + CHORDS, color.chord, 3) : '');
    }).join('');
    return { drawn, time };
}

// ---- the grid ----

export function grid({ piece }: Pictured, top: number, bottom: number): Drawn {
    const PER_ROW = 4, GAP = 6, CELL = 58, HEAD = 30, wideBar = (ROOM - GAP * (PER_ROW - 1)) / PER_ROW;
    const slots = slotsOf(piece.bars), sections = new Map(piece.sections.map(one => [one.from, one])), changes = new Map(piece.changes.map(one => [one.bar, one]));
    const placed: { bar: Bar; x: number; y: number; first: boolean }[] = [];
    let heads = '', y = top - 4, column = PER_ROW;
    for (const bar of piece.bars) {
        const section = sections.get(bar.index), change = changes.get(bar.index), begins = !!section || !!change;
        if (begins || column === PER_ROW) {
            if (placed.length) y += CELL + GAP;
            if (y + (begins ? HEAD : 0) + CELL * 0.6 > bottom) break;
            if (begins) {
                let x = EDGE + 2;
                if (section) {
                    heads += write(section.name, chordFace, 20, x, y + 21, color.ink);
                    x += wide(section.name, chordFace, 20) + 18;
                }
                if (change) heads += changed(change, bar, 19, x, y + 21).drawn;
                y += HEAD;
            }
            column = 0;
        }
        placed.push({ bar, x: EDGE + column * (wideBar + GAP), y, first: column === 0 });
        column++;
    }
    const now = soundingAmong(placed.filter(one => one.y + CELL <= bottom).map(one => one.bar));
    const drawn = placed.map(({ bar, x, y, first }) => {
        const sounds = bar === now, before = bar.lacks?.end === 'start' ? bar.lacks.beats : 0, cells = bar.beats.length + (bar.lacks?.beats ?? 0), beat = wideBar / cells;
        // each name has the room up to the next one
        const names = slots[bar.index]!.flatMap((parts, k) => {
            let at = before + k;
            return parts.map((slot, j) => {
                const held = first && k === 0 && j === 0 && !slot.label ? partName(slot.part) : null, name = slot.label ?? held, left = at;
                at += slot.share;
                return name ? [{ name: slot.part.chord ? nameParts(name) : silence(name), left: x + left * beat, held: !slot.label }] : [];
            }).flat();
        });
        return rect(x, y, wideBar, CELL, sounds ? NOW : BLOCK, 7) + rect(x, y + 3, 3, CELL - 6, sounds ? color.chord : color.rule)
            + (sounds ? rect(x + before * beat, y, beat, CELL, mixed(color.chord, 0.14, NOW)) : '')
            + Array.from({ length: cells - 1 }, (_, i) => upright(x + (i + 1) * beat, y + 18, CELL - 18, color.rule, 1)).join('')
            + write(String(bar.number), plain, 13, x + 8, y + 16, color.quiet)
            + names.map(({ name, left, held }, i) => fitted(name, 24, left + 8, y + 45, (names[i + 1]?.left ?? x + wideBar) - left - 12, false, held ? color.quiet : color.ink)).join('');
    }).join('');
    return { drawn: heads + drawn, time: now?.start ?? 0 };
}

// ---- the iReal Pro chart ----

export function ireal({ piece }: Pictured, top: number, bottom: number): Drawn {
    const rows = rowsOf(writtenBars(piece)), marks = marksOf(piece), PAD = 18, TALL = 64, left = EDGE + PAD, room = ROOM - 2 * PAD, first = piece.changes[0];
    const HEAD = 34, seen = rows.slice(0, Math.ceil((bottom - top - HEAD) / TALL));
    const now = soundingAmong(seen.slice(0, Math.floor((bottom - top - HEAD) / TALL)).flatMap(row => row.bars.map(one => one.bar)));
    let drawn = `<rect x="${EDGE}" y="${top - 4}" width="${ROOM}" height="${bottom - top + 40}" rx="10" fill="${color.page}" stroke="${color.rule}" stroke-width="1.5"/>`;
    if (first) drawn += changed(first, piece.bars[0]!, 18, left, top + 20).drawn;
    seen.forEach((row, r) => {
        const y = top + HEAD + r * TALL, cells = row.widths.reduce((sum, one) => sum + one, 0);
        let x = left, lines = '';
        row.bars.forEach((item, i) => {
            const own = room * row.widths[i]! / cells, mark = marks.get(item.bar.index), meter = item.meter ? 26 : 0;
            if (item.bar === now) drawn += rect(x, y, own, TALL, NOW);
            lines += upright(x + own, y, TALL, color.ink, 1.5);
            if (mark) {
                const box = wide(mark, chordFace, 15) + 9;
                drawn += `<rect x="${x + 6}" y="${y + 3}" width="${box}" height="19" fill="${color.page}" stroke="${color.ink}" stroke-width="1.7"/>${write(mark, chordFace, 15, x + 10.5, y + 18, color.ink)}`;
            }
            if (item.meter) for (const [text, down] of [[item.meter.top, 0], [item.meter.bottom, 17]] as const) drawn += write(text, bold, 18, x + 12, y + 39 + down, color.ink);
            const from = x + 9 + meter, cell = (own - 9 - meter) / item.cells.length;
            item.cells.forEach((one, k) => {
                if (one === 'slash') drawn += write('/', nameFace, 26, from + k * cell, y + 50, color.quiet);
                if (!one || one === 'slash') return;
                // it may reach over the blank cells after it
                const next = item.cells.findIndex((other, n) => n > k && other !== null), reach = ((next < 0 ? item.cells.length : next) - k) * cell - 5;
                drawn += one.chord ? slanted(nameParts(one.name), 27, from + k * cell, y + 50, reach) : write(one.name === '‖' ? 'X' : one.name, bold, 18, from + k * cell, y + 50, color.ink);
            });
            x += own;
        });
        drawn += lines + upright(left, y, TALL, color.ink, 4);
    });
    return { drawn, time: now?.start ?? 0 };
}

/** A chord's name in the chart's slanted letters. */
function slanted(name: NamePart[], size: number, x: number, y: number, room: number): string {
    const faces = [...nameFace, ...bold], own = (part: NamePart, size: number) => (part.place === 'line' ? size : size * 0.75);
    size = Math.min(size, size * room / name.reduce((sum, part) => sum + wide(part.text, faces, own(part, size)), 0));
    return name.map(part => {
        const drawn = write(part.text, faces, own(part, size), x, y + size * { line: 0, sub: 0.19, sup: -0.38 }[part.place], color.ink);
        x += wide(part.text, faces, own(part, size));
        return drawn;
    }).join('');
}

// ---- the band chart ----

export function band({ piece, chart }: Pictured, top: number, bottom: number): Drawn {
    const PER_ROW = 8, NAMES = 150, TALL = 46, GAP = 10, TIMES = 52;
    const parts = (chart?.bandChart ?? bandChartOf(piece)).parts.map(part => ({
        ...part, passages: passagesOf(part.bars, bar => JSON.stringify([bar.chords.map(one => [one.kind, one.name]), bar.note ?? null])),
    }));
    type Placed = { bar: typeof parts[number]['bars'][number]; x: number; y: number; width: number; group: boolean };
    const bars: Placed[] = [];
    let drawn = '', y = top;
    for (const part of parts) {
        if (y > bottom) break;
        const from = y, ink = partColor(part.label);
        for (const { times } of part.passages) {
            const again = times.length > 1, width = (ROOM - NAMES - 12 - (again ? TIMES : 0)) / PER_ROW, begun = y;
            times[0]!.forEach((bar, i) => {
                if (i && i % PER_ROW === 0) y += TALL;
                bars.push({ bar, x: EDGE + NAMES + 12 + (i % PER_ROW) * width, y, width, group: i % 4 === 3 });
            });
            y += TALL;
            if (again) drawn += upright(RIGHT - TIMES + 6, begun, y - begun, color.ink, 2.5) + write(`×${times.length}`, chordFace, 20, RIGHT - TIMES + 16, (begun + y) / 2 + 7, color.ink);
        }
        drawn += `<path d="M${EDGE + NAMES} ${from}V${y}" stroke="${mixed(ink, 0.6, color.wash)}" stroke-width="4" stroke-dasharray="4 4"/>`
            + write(cut(part.name, chordFace, 20, NAMES - 14), chordFace, 20, EDGE, (from + Math.min(y, bottom)) / 2 + 7, ink);
        y += GAP;
    }
    const whole = bars.filter(one => one.y + TALL <= bottom && one.bar.chords.length), now = whole[Math.floor(whole.length / 2)];
    return {
        time: now?.bar.start ?? 0,
        drawn: drawn + bars.filter(one => one.y < bottom).map(one => {
            const { bar, x, y, width, group } = one, names = bar.chords.map(one => (one.name ? nameParts(one.name) : silence(one.kind === 'stop' ? 'X' : 'N.C.')));
            const size = Math.min(23, 23 * (width - 14) / names.reduce((sum, name) => sum + chordWide(name, 23) + 9, 0)), widths = names.map(name => chordWide(name, size));
            const free = (width - widths.reduce((sum, one) => sum + one, 0)) / (names.length + 1);
            let at = x;
            return (one === now ? rect(x, y, width, TALL, NOW) + rect(x, y + TALL - 3, width, 3, color.chord) : '')
                + upright(x + width, y, TALL, group ? color.quiet : color.rule, group ? 2.5 : 1.5)
                + (bar.note ? write(cut(bar.note, plain, 12, width - 12), plain, 12, x + 7, y + 13, color.quiet) : '')
                + names.map((name, i) => {
                    at += free + (i ? widths[i - 1]! : 0);
                    return chord(name, size, at, y + (bar.note ? 37 : 31), false, color.ink);
                }).join('');
        }).join(''),
    };
}

// ---- what is told ----

const SIGNS: Record<string, string> = { '♭': '\u{ED60}', '♮': '\u{ED61}', '♯': '\u{ED62}' };

/** The words of a line of Markdown, each bold or not. */
function told(text: string): { word: string; strong: boolean }[] {
    let strong = false;
    return text.replace(/[♭♮♯]/g, sign => SIGNS[sign]!).replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/`([^`]*)`/g, '$1').split(/(\*\*|__)/).flatMap(piece => {
        if (piece === '**' || piece === '__') {
            strong = !strong;
            return [];
        }
        return (piece.replace(/(?<![\p{L}\d])[*_]|[*_](?![\p{L}\d])/gu, '').match(/\S+\s*|\s+/g) ?? []).map(word => ({ word, strong }));
    });
}

export function commentary({ told: text }: Pictured, top: number, bottom: number): Drawn {
    const SIZE = 26, LINE = 37;
    const pieces: string[] = [];
    for (const piece of text!.replace(/^(```|~~~)[\s\S]*?^\1.*$/gm, '\n|\n').replace(/^#+\s.*$/gm, '$&\n').split(/\n\s*\n/).map(one => one.trim())) {
        // the drawings and the tables are the page's, with the heading over them; so are the lines between
        if (piece.startsWith('|')) {
            if (pieces.at(-1)?.startsWith('#')) pieces.pop();
        } else if (piece && !/^(---|\*\*\*)/.test(piece)) pieces.push(piece);
    }
    let drawn = '', y = top + 6;
    for (const piece of pieces) {
        const heading = /^#+\s+(.*)/.exec(piece)?.[1], size = heading ? SIZE * 1.12 : SIZE;
        if (heading && y > top + 6) y += 8;
        for (const item of heading ? [heading] : piece.split(/\n(?=\s*(?:[-*]|\d+\.)\s)/)) {
            let x = EDGE;
            y += LINE;
            for (const { word, strong } of told(item.replace(/^\s*[-*]\s+/, '• ').replace(/^>\s?/gm, '').replace(/\s*\n\s*/g, ' '))) {
                const faces = [...heading || strong ? bold : said, ...music], room = wide(word.trimEnd(), faces, size);
                if (x + room > RIGHT) {
                    x = EDGE;
                    y += LINE;
                }
                if (y - LINE > bottom) return { drawn, time: 0 };
                if (word.trim()) drawn += write(word.trimEnd(), faces, size, x, y, color.ink);
                x += wide(word, faces, size);
            }
        }
        y += 12;
    }
    return { drawn, time: 0 };
}
