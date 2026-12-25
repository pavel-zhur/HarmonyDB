// What can be taken from a song's page: each of its views as a PDF or pictures, its text, words, chart and score in the
// formats other programs read, its instruments apart — any of them together. One file is saved as it is, several in an
// archive. All in the key and with the signs the page shows.

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { WaitBox, type NodeHtml } from '../shelf.ts';
import type { Chords, Song } from '../songs.ts';
import { heldIn, plainOf } from './Plain.tsx';
import { settingsOf, type Shown } from './shown.ts';
import type { Way } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/arrangement/wayOf';
import type * as Work from './work.tsx';
import type { View } from './views.ts';
import { zip } from './zip.ts';

export interface Material { song: Song; chords: Chords; sheet: NodeHtml; shown: Shown; view: View; part: number | null; capo: number; told: string | null; draw: (view: View | null) => void; work: typeof Work | null; way: Way }
type Format = 'pdf' | 'png' | 'txt' | 'cho' | 'html' | 'musicxml' | 'mid' | 'lrc' | 'flac' | 'json' | 'md';
type What = View | 'words' | 'chordFiles' | 'tracks';
type File = { name: string; bytes: Uint8Array<ArrayBuffer> };

const NAMES: Record<Format, string> = { pdf: 'PDF', png: 'PNG', txt: 'TXT', cho: 'ChordPro', html: 'iReal Pro', musicxml: 'MusicXML', mid: 'MIDI', lrc: 'LRC', flac: 'FLAC', json: 'JSON', md: 'Markdown' };
const TYPES: Partial<Record<Format, string>> = { pdf: 'application/pdf', png: 'image/png' };

const DRAWN_MS = 100, STILL = 4, LONGEST = 200;

/** The page as paper is: white, whatever the theme, and as wide (song.css); the views draw themselves anew for it, and then as they were. */
export async function onPaper(run: () => Promise<void> | void): Promise<void> {
    const root = document.documentElement, theme = root.dataset.theme, place = scrollY;
    root.dataset.paper = '';
    root.dataset.theme = 'light';
    try {
        await drawn();
        await run();
    } finally {
        delete root.dataset.paper;
        if (theme) root.dataset.theme = theme;
        else delete root.dataset.theme;
        requestAnimationFrame(() => scrollTo(0, place));
    }
}

/** Waits until the open view is there and does not change any more. */
async function drawn(): Promise<void> {
    let last = '', still = 0;
    for (let i = 0; i < LONGEST; i++) {
        await new Promise(passed => setTimeout(passed, DRAWN_MS));
        const view = document.querySelector('.song-view')!;
        const now = view.querySelector('.loading, .song-said') ? '' : `${view.scrollHeight} ${view.querySelectorAll('*').length}`;
        still = now && now === last ? still + 1 : 0;
        last = now;
        if (still === STILL) {
            await document.fonts.ready;
            return;
        }
    }
    throw new Error('The view is not drawn');
}

function save(blob: Blob, name: string): void {
    const link = document.createElement('a'), address = URL.createObjectURL(blob);
    link.href = address;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(address), 60_000);
}

export function Download({ song, chords, sheet, shown, view, capo: pageCapo, told, draw, work, way, onClose }: Material & { onClose: () => void }) {
    const { t } = useTranslation();
    const [there, setThere] = useState<Awaited<ReturnType<typeof Work.material>> | null>(null);
    const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set([`${view}.pdf`]));
    const [part, setPart] = useState<number | null>(null);
    const [failed, setFailed] = useState(false);
    const left = useRef<AbortController>();

    useEffect(() => {
        work?.material(chords.id, { title: song.title, artists: song.artists, madeBy: chords.madeBy, link: location.origin + location.pathname }, chords.told, way).then(setThere, (error: unknown) => {
            console.error(error);
            setFailed(true);
        });
    }, [work, song, chords, way]);
    useEffect(() => () => left.current?.abort(), []);

    const rows: [What, Format[]][] = !there ? [] : ([
        ['arrangement', ['pdf', 'png', 'txt', 'cho']],
        ['words', there.words ? ['lrc'] : []],
        ['lead', ['pdf', 'png']],
        ['time', ['pdf', 'png']],
        ['grid', ['pdf', 'png']],
        ['ireal', ['pdf', 'png', ...there.ireal ? ['html' as const] : []]],
        ['band', ['pdf', 'png']],
        ['score', there.has.score ? ['pdf', 'png', 'musicxml', ...there.midi ? ['mid' as const] : []] : []],
        ['tabs', there.has.tabs ? ['pdf', 'png', 'musicxml'] : []],
        ['commentary', there.told ? ['pdf', 'png', 'md'] : []],
        ['chordFiles', there.chords ? ['json', 'musicxml', 'mid'] : []],
        ['tracks', ['flac']],
    ] satisfies [What, Format[]][]).filter(([, formats]) => formats.length > 0);
    const all = rows.flatMap(([what, formats]) => formats.map(format => `${what}.${format}`));
    const whole = chosen.size === all.length;

    const toggle = (one: string) => setChosen(before => {
        const next = new Set(before);
        if (!next.delete(one)) next.add(one);
        return next;
    });

    const artists = song.artists.join(', ');
    const title = `${artists} – ${song.title}`.replace(/[\\/:*?"<>|]/g, '');
    const label = (what: What) => t(what === 'words' ? 'timedWords' : what === 'tracks' || what === 'chordFiles' ? what : `view_${what}`);

    const make = async (signal: AbortSignal): Promise<File[]> => {
        const files: File[] = [], wanted = (what: What, format: Format) => chosen.has(`${what}.${format}`);
        const add = (what: What, format: Format, content: string | Uint8Array<ArrayBuffer>, more = '') => files.push({
            name: `${title} (${label(what)}${more}).${format}`, bytes: typeof content === 'string' ? new TextEncoder().encode(content) : content,
        });

        const { textFile, chordPro, lrc, irealFile } = await import('./texts.ts');
        const link = location.origin + location.pathname;
        const settings = settingsOf(shown), { key, capo } = heldIn({ chords, shown, way });
        if (wanted('arrangement', 'txt')) add('arrangement', 'txt', textFile(plainOf({ song, chords, sheet, shown, way }, t), link));
        if (wanted('arrangement', 'cho')) add('arrangement', 'cho', chordPro(sheet, settings, { title: song.title, artists: song.artists, key, capo, meter: chords.meter, tempo: chords.beatsPerMinute, link }));
        if (wanted('words', 'lrc')) add('words', 'lrc', lrc(there!.words!, song.title, artists));
        if (wanted('ireal', 'html')) add('ireal', 'html', irealFile(there!.ireal!(shown.tone, shown.alteration), title));
        if (wanted('score', 'musicxml')) add('score', 'musicxml', there!.musicXml(shown.tone, shown.alteration));
        if (wanted('tabs', 'musicxml')) add('tabs', 'musicxml', there!.tabs(shown.tone, shown.alteration, pageCapo));
        if (wanted('commentary', 'md')) add('commentary', 'md', there!.told!(told));
        if (wanted('chordFiles', 'json')) add('chordFiles', 'json', there!.chords!.json(shown.tone, shown.alteration));
        if (wanted('chordFiles', 'musicxml')) add('chordFiles', 'musicxml', there!.chords!.musicXml(shown.tone, shown.alteration));
        if (wanted('chordFiles', 'mid')) add('chordFiles', 'mid', there!.chords!.midi(shown.tone));
        if (wanted('score', 'mid')) add('score', 'mid', there!.midi!(shown.tone));

        const drawings = rows.filter(([what]) => wanted(what, 'pdf') || wanted(what, 'png')).map(([what]) => what as View);
        if (drawings.length) {
            const { pictures, pdf, bytesOf } = await import('./pictures.ts');
            try {
                await onPaper(async () => {
                    for (const [i, what] of drawings.entries()) {
                        signal.throwIfAborted();
                        setPart(i / drawings.length);
                        draw(what);
                        await drawn();
                        const pages = await pictures(document.querySelector<HTMLElement>('main.song')!);
                        if (wanted(what, 'pdf')) add(what, 'pdf', await pdf(pages));
                        if (wanted(what, 'png')) for (const [n, page] of pages.entries()) add(what, 'png', await bytesOf(page, 'image/png'), pages.length > 1 ? ` ${n + 1}` : '');
                    }
                });
            } finally {
                draw(null);
            }
        }

        if (wanted('tracks', 'flac')) {
            setPart(0);
            const { stems } = await work!.files(chords.id);
            const answers = await Promise.all(stems.map(({ url }) => fetch(url, { signal })));
            const wrong = answers.find(one => !one.ok);
            if (wrong) throw new Error(`${wrong.url}: ${wrong.status}`);
            const total = answers.reduce((sum, one) => sum + Number(one.headers.get('Content-Length')), 0);
            let come = 0;
            await Promise.all(answers.map(async (answer, i) => {
                const chunks: Uint8Array<ArrayBuffer>[] = [], reader = answer.body!.getReader();
                for (;;) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    chunks.push(value);
                    come += value.length;
                    setPart(total ? come / total : 0);
                }
                files.push({ name: `${title} (${t(`stem_${stems[i]!.stem}`)}).flac`, bytes: new Uint8Array(await new Blob(chunks).arrayBuffer()) });
            }));
        }
        return files;
    };

    const start = () => {
        const { signal } = left.current = new AbortController();
        setFailed(false);
        setPart(0);
        make(signal).then(files => {
            if (files.length === 1) save(new Blob([files[0]!.bytes], { type: TYPES[files[0]!.name.split('.').at(-1) as Format] ?? 'application/octet-stream' }), files[0]!.name);
            else save(zip(files), `${title}.zip`);
        }).catch((error: unknown) => {
            if (signal.aborted) return;
            console.error(error);
            setFailed(true);
        }).finally(() => setPart(null));
    };
    const print = () => {
        onClose();
        void onPaper(() => window.print());
    };

    if (!there && !failed) return <p className="note tool-said">{t('viewLoading')}</p>;
    return (
        <div className="tool-files">
            {rows.map(([what, formats]) => (
                <div key={what} role="group" aria-label={label(what)}>
                    <span>{label(what)}</span>
                    <span className="chips">
                        {formats.map(format => {
                            const one = `${what}.${format}`;
                            return <button type="button" key={format} className={chosen.has(one) ? 'chip on' : 'chip'} aria-pressed={chosen.has(one)} onClick={() => toggle(one)}>{NAMES[format]}</button>;
                        })}
                    </span>
                </div>
            ))}
            <div className="tool-files-do">
                <button type="button" className="tool-main" disabled={!chosen.size || part !== null} onClick={start}>{t(chosen.size > 1 ? 'downloadZip' : 'download')}</button>
                <button type="button" className="tool" onClick={() => setChosen(whole ? new Set() : new Set(all))}>{t(whole ? 'chooseNone' : 'chooseAll')}</button>
                <button type="button" className="tool" onClick={print}>{t('print')}</button>
            </div>
            {failed && <p className="note">{t('downloadFailed')}</p>}
            {part !== null && createPortal(
                <div className="tool-making">
                    <WaitBox part={part} />
                    <p>{t('making')}</p>
                    <button type="button" onClick={() => left.current?.abort()}>{t('cancel')}</button>
                </div>, document.body)}
        </div>
    );
}
