// The views written on staves in a song's picture: the lead sheet, the score and the tabs, drawn by what draws them on the
// page (the shelf's views/lead, views/score, views/tabs with OpenSheetMusicDisplay), here on a page of linkedom's, its
// text measured and written in the picture's own faces. It makes that page this thread's own: pictures.ts keeps a thread for it.

import { DOMParser, Node, parseHTML } from 'linkedom';
import type { Font } from 'opentype.js';
import type { Pictured } from '../src/pictured.ts';
import { excerptOf } from '../src/song/excerpt.ts';
import { asRecorded, settingsOf } from '../src/song/shown.ts';
import { layoutSheet } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/lead/layout';
import { musicOf } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/lead/music';
import { namesIn } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/lead/names';
import { renderSheet } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/lead/render';
import { markTop, stringParts, tabbed } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/tabs/tabs';
import { waysOf } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/tabs/ways';
import { EDGE, ROOM, bold, chordFace, color, music, plain, said, sungFace, wide, write } from './drawing.ts';
import type { Drawn } from './views.ts';

const { document, window } = parseHTML('<!DOCTYPE html><html><body></body></html>');

/** The faces for a text's style, as the page would have them. */
function facesFor(family: string, weight: string, style: string): Font[] {
    if (/Bravura/.test(family)) return music;
    if (/Times|serif/i.test(family) && !/sans/i.test(family)) return Number(weight) >= 600 || weight === 'bold' ? bold : style === 'italic' ? [...sungFace, ...said] : said;
    return Number(weight) >= 600 || weight === 'bold' ? chordFace : plain;
}
const pixels = (size: string) => parseFloat(size) * (/pt/.test(size) ? 4 / 3 : 1);

/** What measures a text (CanvasRenderingContext2D): its font as CSS writes it. */
const measurer = {
    font: '',
    measureText(text: string) {
        const [, before = '', size = '10px', family = ''] = /^(.*?)([\d.]+(?:px|pt))\S*\s+(.*)$/.exec(this.font) ?? [], px = pixels(size);
        const weight = /\b(bold|\d{3})\b/.exec(before)?.[1] ?? '400', style = /italic/.test(before) ? 'italic' : 'normal';
        return {
            width: wide(text, facesFor(family, weight, style), px),
            actualBoundingBoxAscent: px * 0.72, actualBoundingBoxDescent: px * 0.02, fontBoundingBoxAscent: px * 0.9, fontBoundingBoxDescent: px * 0.25,
        };
    },
};
/** The room a text of a drawing takes (SVGGraphicsElement.getBBox). */
function boxOf(text: Element) {
    const of = (name: string, other: string) => text.getAttribute(name) ?? other, size = pixels(of('font-size', '10'));
    const width = wide(text.textContent!, facesFor(of('font-family', ''), of('font-weight', '400'), of('font-style', 'normal')), size);
    return { x: parseFloat(of('x', '0')), y: parseFloat(of('y', '0')) - size * 0.9, width, height: size * 1.15 };
}
const create = document.createElement.bind(document), createIn = document.createElementNS.bind(document);
Object.assign(document, {
    createElement(name: string) {
        const made = create(name);
        if (name === 'canvas') Object.assign(made, { getContext: () => measurer });
        return made;
    },
    createElementNS(space: string, name: string) {
        const made = createIn(space, name);
        if (name === 'text') Object.assign(made, { getBBox: () => boxOf(made as unknown as Element) });
        return made;
    },
});
Object.assign(window, { devicePixelRatio: 1, getComputedStyle: () => ({ getPropertyValue: () => '', paddingLeft: '0px', paddingRight: '0px' }) });
Object.assign(globalThis, { document, window, Node, DOMParser, HTMLElement: window.HTMLElement, XMLSerializer: class { serializeToString(doc: { toString(): string }) { return doc.toString(); } } });

const osmd = await import('opensheetmusicdisplay');
const { doubleSigns, freeTime, placeHarmonies, teachEngraver, writeTabs } = await import('../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/score/engraving');
teachEngraver();

/** The colours the page's styles give the lead sheet (lead.css). */
const BY_CLASS: Record<string, Record<string, string>> = {
    'ls-staff': { stroke: color.ink, 'stroke-opacity': '.6' }, 'ls-solid': { fill: color.ink }, 'ls-section': { fill: 'none', stroke: color.ink },
};

/** A drawing with its text as outlines, for a renderer that has no faces. */
function outlined(drawing: Element): string {
    for (const el of drawing.querySelectorAll('.ls-barbg, .ls-beatbg, .ls-head, .ls-hit')) el.remove();
    for (const [name, looks] of Object.entries(BY_CLASS)) {
        for (const el of drawing.querySelectorAll(`.${name}`)) for (const [key, value] of Object.entries(looks)) el.setAttribute(key, value);
    }
    for (const text of drawing.querySelectorAll('text')) {
        /** What the text, or what it stands in, is told to be. */
        const told = (el: Element, name: string): string | null => el.getAttribute(name) ?? (el === drawing || !el.parentElement ? null : told(el.parentElement, name));
        let out = '';
        const runs = [...text.querySelectorAll('tspan')];
        for (const run of runs.length ? runs : [text]) {
            const faces = facesFor(told(run, 'font-family') ?? '', told(run, 'font-weight') ?? '400', told(run, 'font-style') ?? 'normal');
            const soft = text.getAttribute('class')?.includes('ls-soft'), given = told(run, 'fill');
            const size = pixels(told(run, 'font-size') ?? '10'), x = parseFloat(told(run, 'x') ?? '0'), y = parseFloat(told(run, 'y') ?? '0');
            const shift = told(run, 'text-anchor') === 'middle' ? wide(run.textContent!, faces, size) / 2 : 0;
            out += write(run.textContent!, faces, size, x - shift, y, soft ? color.quiet : given && given !== 'black' && given !== 'none' ? given : color.ink);
        }
        const place = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        // (the page reads a mark closed in itself as one left open)
        place.innerHTML = out.replaceAll('/>', '></path>');
        const moved = text.getAttribute('transform');
        if (moved) place.setAttribute('transform', moved);
        text.replaceWith(place);
    }
    return drawing.innerHTML;
}

const light = (x: number, y: number, width: number, height: number, thick = 0.12) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${color.chord}" fill-opacity="${thick}"/>`;
const line = (x: number, y: number, height: number) => `<path d="M${x} ${y}v${height}" stroke="${color.chord}" stroke-width="3"/>`;

/** The one in the middle. */
const middle = <T>(all: readonly T[]) => all[Math.floor(all.length / 2)];

export function lead({ piece, lyrics, arrangement }: Pictured, top: number, bottom: number): Drawn {
    const sheetMusic = musicOf(piece, lyrics ?? null, namesIn(settingsOf(asRecorded)), arrangement);
    const sheet = layoutSheet(sheetMusic, {
        width: ROOM, space: 10.5, writing: 'slashes', said: said => said,
        measure: (text, px, weight) => wide(text, weight >= 600 ? chordFace : plain, px),
    });
    const { systems } = renderSheet(sheet, sheetMusic, { beat: () => '' });
    const seen: { system: typeof sheet.systems[number]; y: number }[] = [];
    let y = top - 6, drawn = '';
    for (const [i, system] of sheet.systems.entries()) {
        if (y + system.staffTop > bottom) break;
        seen.push({ system, y });
        drawn += `<svg x="${EDGE}" y="${y}" width="${system.width}" height="${system.height}" viewBox="0 0 ${system.width} ${system.height}" overflow="visible">${outlined(systems[i]!)}</svg>`;
        y += system.height + 10;
    }
    const whole = seen.filter(one => one.y + one.system.bottom <= bottom + 12), bars = (whole.length ? whole : seen).flatMap(({ system, y }) => system.bars.map(bar => ({ system, y, bar })));
    const now = middle(bars.filter(one => one.system.chords.some(chord => chord.bar === one.bar.index && !chord.reminder))) ?? middle(bars);
    if (!now) return { drawn, time: 0 };
    const { system, bar } = now, tall = system.bottom - system.top;
    return {
        time: piece.bars[bar.index]!.start,
        drawn: light(EDGE + bar.left, now.y + system.top, bar.right - bar.left, tall) + line(EDGE + bar.beatX[0]! - 5, now.y + system.top, tall) + drawn,
    };
}

/** The first bar of a part, or of any, that has a note; from 1. */
function firstPlayed(xml: string, part: number | null): number {
    const parts = [...new DOMParser().parseFromString(xml, 'text/xml').querySelectorAll('score-partwise > part')] as unknown as Element[];
    const played = parts.filter((_, i) => part === null || i === part).map(one => [...one.querySelectorAll('measure')].findIndex(measure => measure.querySelector('note > pitch, note > unpitched')));
    return Math.min(...played.filter(at => at >= 0), Infinity) === Infinity ? 1 : Math.min(...played.filter(at => at >= 0)) + 1;
}

/** How many bars are engraved: more than the picture has room for. */
const BARS = 14;

async function engraved(xml: string, bars: { from: number; times: number[] }, tabs: boolean, top: number, bottom: number): Promise<Drawn> {
    const host = document.createElement('div');
    for (const name of ['clientWidth', 'offsetWidth']) Object.defineProperty(host, name, { value: ROOM });
    document.body.append(host);
    try {
        const engraver = new osmd.OpenSheetMusicDisplay(host, {
            autoResize: false, backend: 'svg', drawTitle: false, drawComposer: false, drawCredits: false, drawPartNames: false, autoGenerateMultipleRestMeasuresFromRestMeasures: false,
            defaultColorMusic: color.ink, defaultColorNotehead: color.ink, defaultColorStem: color.ink, defaultColorRest: color.ink, defaultColorLabel: color.ink, defaultColorTitle: color.ink,
            ...tabs && { pageBackgroundColor: color.wash },
        });
        doubleSigns(engraver);
        const rules = engraver.EngravingRules;
        rules.RenderStringNumbersClassical = false;
        // (the engraver writes it over the section's name and the chord)
        rules.MetronomeMarksDrawn = false;
        rules.PageTopMargin = rules.PageLeftMargin = rules.PageRightMargin = 0;
        if (tabs) writeTabs(engraver);
        await engraver.load(xml);
        freeTime(engraver, xml);
        if (placeHarmonies(engraver, xml)) engraver.updateGraphic();
        // as large as lets a whole line of the staves be seen, but no smaller than can be read
        const LARGEST = tabs ? 1.15 : 0.95, SMALLEST = 0.55;
        const heightOf = () => (engraver.GraphicSheet.MusicPages[0]!.MusicSystems[0]!.PositionAndShape.Size.height + 4) * 10 * engraver.Zoom;
        engraver.Zoom = LARGEST;
        engraver.render();
        if (heightOf() > bottom - top) {
            engraver.Zoom = Math.max(SMALLEST, LARGEST * (bottom - top) / heightOf());
            engraver.render();
        }
        const unit = 10 * engraver.Zoom, places = engraver.GraphicSheet.MeasureList.map(staves => {
            const all = staves.filter(one => one?.PositionAndShape), ys = all.map(one => one.PositionAndShape.AbsolutePosition.y), first = all[0]!;
            return { x: first.PositionAndShape.AbsolutePosition.x * unit, y: Math.min(...ys) * unit, width: first.PositionAndShape.Size.width * unit, height: (Math.max(...ys) - Math.min(...ys) + (tabs ? 6 : 4)) * unit, begins: first.beginInstructionsWidth * unit };
        });
        const whole = places.map((place, i) => ({ place, i })).filter(({ place }) => top + place.y + Math.min(place.height, 60) <= bottom), now = middle(whole);
        const svg = host.querySelector('svg')!, drawn = `<svg x="${EDGE}" y="${top}" width="${ROOM}" height="${bottom - top + 60}" overflow="visible" viewBox="0 0 ${ROOM / engraver.Zoom} ${(bottom - top + 60) / engraver.Zoom}">${outlined(svg)}</svg>`;
        if (!now) return { drawn, time: 0 };
        // (a tab's stems stand over it)
        const { x, y, width, height, begins } = now.place, over = unit * (tabs ? 5 : 2);
        return {
            time: bars.times[bars.from - 1 + now.i] ?? 0,
            drawn: drawn + light(EDGE + x, top + y - over, width, height + over + unit * 2) + line(EDGE + x + begins + unit * 0.35, top + y - over, height + over + unit * 2),
        };
    } finally {
        host.remove();
    }
}

/** The score written from its first bar that is played on. */
function beginning(xml: string, part: number | null): { xml: string; from: number } {
    const from = firstPlayed(xml, part), count = (xml.match(/<measure\b/g) ?? []).length / Math.max(1, (xml.match(/<part\s/g) ?? []).length);
    return { xml: excerptOf({ musicXml: xml }, from, Math.min(Math.floor(count), from + BARS - 1), null)!.musicXml, from };
}

/** The score without the parts that are silent in its first bars. */
function playing(xml: string): string {
    const SOON = 4, doc = new DOMParser().parseFromString(xml, 'text/xml') as unknown as Document;
    const parts = [...doc.querySelectorAll('score-partwise > part')];
    const silent = parts.filter(part => ![...part.querySelectorAll('measure')].slice(0, SOON).some(bar => bar.querySelector('note > pitch, note > unpitched')));
    if (!silent.length || silent.length === parts.length) return xml;
    // what is written over the staves goes over the first that stays
    markTop(parts.find(part => !silent.includes(part))!, silent, (name, text, inside = []) => {
        const made = doc.createElement(name);
        if (text !== undefined) made.textContent = String(text);
        made.append(...inside);
        return made;
    });
    for (const part of silent) {
        [...doc.querySelectorAll('score-part')].find(one => one.getAttribute('id') === part.getAttribute('id'))?.remove();
        part.remove();
    }
    // a bracket of the parts has lost some of them
    for (const group of doc.querySelectorAll('part-group')) group.remove();
    return new XMLSerializer().serializeToString(doc);
}

const startsOf = ({ score, piece }: Pictured) => score!.times?.bars.map(bar => bar.beats[0]!) ?? piece.bars.map(bar => bar.start);

export function score(song: Pictured, top: number, bottom: number): Promise<Drawn> {
    const { xml, from } = beginning(song.score!.musicXml, null);
    return engraved(playing(xml), { from, times: startsOf(song) }, false, top, bottom);
}

export function tabs(song: Pictured, top: number, bottom: number): Promise<Drawn> {
    const written = song.score!, parts = stringParts(written), part = parts.find(one => one.index === song.part) ?? parts[0]!;
    // (its tuning and its frets are the whole song's)
    const tab = tabbed(written.musicXml, part, { tone: 0, capo: null, notes: false, words: false, ways: waysOf(song.arrangement), times: written.times });
    const { xml, from } = beginning(tab.xml, null);
    return engraved(xml, { from, times: startsOf(song) }, true, top, bottom);
}
