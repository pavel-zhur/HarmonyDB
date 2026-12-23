// What a song's chords are shown in — the key, the capo, flats or sharps, degrees —, the circle of fifths they stand on,
// and what can be taken from the page: a link, a print, the files.

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CircleOfFifths, MenuItem, NoteAlteration, Popover, Qr, RepresentationSettings, SheetKey } from '../shelf.ts';
import type * as Work from './work.tsx';
import { zip } from './zip.ts';

export interface Shown {
    /** semitones from the recording's key, −6…6 */
    tone: number;
    /** the fret the capo is on; 0: none */
    capo: number;
    alteration: NoteAlteration | null;
    degrees: boolean;
}
export const asRecorded: Shown = { tone: 0, capo: 0, alteration: null, degrees: true };

const LAST_FRET = 11;
/** The same key within half an octave of the recording's. */
const near = (semitones: number) => ((semitones % 12) + 18) % 12 - 6;

/** The chords as they are played: with a capo, those the fingers take. */
export function settingsOf({ tone, capo, alteration, degrees }: Shown): RepresentationSettings {
    return new RepresentationSettings(
        { transpose: near(tone - capo), alteration },
        { showDegrees: degrees, chordSuperscripts: true, showNotesAsWritten: alteration === null },
    );
}

export function Tools({ shown, onShow, tonality, chords, title, chordsId, work }: {
    shown: Shown;
    onShow: (shown: Shown) => void;
    /** the recording's key ("F#m") */
    tonality: string | null;
    chords: () => readonly string[];
    title: string;
    chordsId: string;
    work: typeof Work | null;
}) {
    const { t } = useTranslation();
    const [open, setOpen] = useState<{ what: 'tone' | 'circle' | 'share' | 'download'; anchor: HTMLElement } | null>(null);
    const close = () => setOpen(null);
    const button = (what: NonNullable<typeof open>['what'], label: ReactNode) => (
        <button type="button" className={open?.what === what ? 'tool on' : 'tool'} aria-expanded={open?.what === what}
            onClick={(event: MouseEvent<HTMLButtonElement>) => setOpen(open?.what === what ? null : { what, anchor: event.currentTarget })}>{label}</button>
    );
    const pop = (what: NonNullable<typeof open>['what'], label: string, width: number, inside: () => ReactNode) => (
        <Popover anchor={open?.what === what ? open.anchor : null} onClose={close} width={width} label={label}>{open?.what === what && inside()}</Popover>
    );

    // the key it sounds in, whatever the capo
    const name = tonality && SheetKey.parse(tonality).shown(settingsOf({ ...shown, capo: 0 })).name;
    const signs = (alteration: NoteAlteration, sign: string, label: string) => (
        <button type="button" className={shown.alteration === alteration ? 'tool sign on' : 'tool sign'} aria-pressed={shown.alteration === alteration} aria-label={label} title={label}
            onClick={() => onShow({ ...shown, alteration: shown.alteration === alteration ? null : alteration })}>{sign}</button>
    );

    return (
        <div className="tools">
            {button('tone', <>{name ? t('toneOf', { key: name }) : t('key')}{shown.capo > 0 && `, ${t('capoOn', { fret: shown.capo })}`}</>)}
            {signs(NoteAlteration.Flat, '♭', t('flats'))}
            {signs(NoteAlteration.Sharp, '♯', t('sharps'))}
            <button type="button" className={shown.degrees ? 'tool on' : 'tool'} aria-pressed={shown.degrees} onClick={() => onShow({ ...shown, degrees: !shown.degrees })}>{t('degrees')}</button>
            {button('circle', t('circle'))}
            {button('share', t('share'))}
            {button('download', t('download'))}

            {pop('tone', t('key'), 340, () => (
                <div className="tool-tone">
                    <span>{t('key')}</span>
                    <b className="tool-key">{name}</b>
                    <span className="step">
                        <button type="button" aria-label={t('toneLower')} onClick={() => onShow({ ...shown, tone: near(shown.tone - 1) })}>−</button>
                        <b>{shown.tone > 0 ? `+${shown.tone}` : shown.tone < 0 ? `−${-shown.tone}` : 0}</b>
                        <button type="button" aria-label={t('toneHigher')} onClick={() => onShow({ ...shown, tone: near(shown.tone + 1) })}>+</button>
                    </span>
                    <span className="tool-capo">{t('capo')}</span>
                    <span className="step">
                        <button type="button" aria-label={t('capoLess')} disabled={shown.capo === 0} onClick={() => onShow({ ...shown, capo: shown.capo - 1 })}>−</button>
                        <b>{shown.capo}</b>
                        <button type="button" aria-label={t('capoMore')} disabled={shown.capo === LAST_FRET} onClick={() => onShow({ ...shown, capo: shown.capo + 1 })}>+</button>
                    </span>
                    {(shown.tone !== 0 || shown.capo !== 0) && <button type="button" className="tool-back" onClick={() => onShow({ ...shown, tone: 0, capo: 0 })}>{t('toneBack')}</button>}
                </div>
            ))}
            {pop('circle', t('circle'), 340, () => <CircleOfFifths chords={chords()} onPlayed={() => undefined} />)}
            {pop('share', t('share'), 320, () => <Share title={title} />)}
            {pop('download', t('download'), 320, () => <Download title={title} chordsId={chordsId} work={work} onPrint={close} />)}
        </div>
    );
}

const PAPER_DRAWN_MS = 700;

function Share({ title }: { title: string }) {
    const { t } = useTranslation();
    const [copied, setCopied] = useState(false);
    const link = location.origin + location.pathname;
    return (
        <div className="tool-share">
            <Qr text={link} size={180} />
            <input readOnly value={link} aria-label={t('share')} onFocus={event => event.currentTarget.select()} />
            <div>
                <button type="button" className="tool-main" onClick={() => void navigator.clipboard.writeText(link).then(() => setCopied(true))}>{t(copied ? 'copied' : 'copy')}</button>
                {'share' in navigator && <button type="button" className="tool" onClick={() => void navigator.share({ title, url: link }).catch(() => undefined)}>{t('send')}</button>}
            </div>
        </div>
    );
}

/** Printed on white, whatever the theme, as wide as paper is (song.css): the views draw themselves anew for it. */
async function print(): Promise<void> {
    const root = document.documentElement, theme = root.dataset.theme;
    root.dataset.paper = '';
    root.dataset.theme = 'light';
    await new Promise(drawn => setTimeout(drawn, PAPER_DRAWN_MS));
    window.print();
    delete root.dataset.paper;
    if (theme) root.dataset.theme = theme;
    else delete root.dataset.theme;
}

function save(address: string, name: string): void {
    const link = document.createElement('a');
    link.href = address;
    link.download = name;
    link.click();
}

/** A file's name: without what a file cannot be named with. */
const fileName = (title: string, more: string) => `${title.replace(/[\\/:*?"<>|]/g, '')}${more}`;

function Download({ title, chordsId, work, onPrint }: { title: string; chordsId: string; work: typeof Work | null; onPrint: () => void }) {
    const { t } = useTranslation();
    const [part, setPart] = useState<number | null>(null);
    const [failed, setFailed] = useState(false);
    const left = useRef<AbortController>();
    useEffect(() => () => left.current?.abort(), []);

    const get = (task: (work: typeof Work, signal: AbortSignal) => Promise<void>) => {
        if (!work) return;
        const { signal } = left.current = new AbortController();
        setFailed(false);
        task(work, signal).catch((error: unknown) => {
            if (signal.aborted) return;
            console.error(error);
            setFailed(true);
        }).finally(() => setPart(null));
    };
    const midi = () => get(async ({ files }) => {
        const { midiUrl } = await files(chordsId);
        if (!midiUrl) throw new Error(`${chordsId}: no notes file`);
        save(midiUrl, fileName(title, '.mid'));
    });
    const tracks = () => get(async ({ files }, signal) => {
        setPart(0);
        const { stems } = await files(chordsId);
        const answers = await Promise.all(stems.map(({ url }) => fetch(url, { signal })));
        const wrong = answers.find(one => !one.ok);
        if (wrong) throw new Error(`${wrong.url}: ${wrong.status}`);
        const total = answers.reduce((sum, one) => sum + Number(one.headers.get('Content-Length')), 0);
        let come = 0;
        const all = await Promise.all(answers.map(async (answer, i) => {
            const chunks: Uint8Array<ArrayBuffer>[] = [], reader = answer.body!.getReader();
            for (;;) {
                const { done, value } = await reader.read();
                if (done) break;
                chunks.push(value);
                come += value.length;
                setPart(total ? come / total : 0);
            }
            return { name: `${stems[i]!.stem}.flac`, bytes: new Uint8Array(await new Blob(chunks).arrayBuffer()) };
        }));
        const address = URL.createObjectURL(zip(all));
        save(address, fileName(title, '.zip'));
        setTimeout(() => URL.revokeObjectURL(address), 60_000);
    });

    return (
        <>
            <MenuItem sub={t('printHow')} onClick={() => { onPrint(); void print(); }}>{t('print')}</MenuItem>
            <MenuItem onClick={midi}>{t('midi')}</MenuItem>
            <MenuItem sub={part === null ? t('tracksHow') : `${Math.floor(part * 100)}%`} onClick={() => { if (part === null) tracks(); }}>{t('tracks')}</MenuItem>
            {failed && <p className="note">{t('downloadFailed')}</p>}
        </>
    );
}
