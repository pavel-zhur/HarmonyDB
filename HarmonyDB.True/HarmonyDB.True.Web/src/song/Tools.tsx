// What a song's chords are shown in — the key, the capo, flats or sharps, simplified or not, degrees —, the circle of fifths they stand on,
// and what can be taken from the page: a link, the files (Download.tsx).

import { useState, type MouseEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CircleOfFifths, MenuItem, NoteAlteration, Popover, Qr, RepresentationSettings, SheetKey } from '../shelf.ts';
import { Accidental } from './Accidental.tsx';
import { Sign } from './signs.tsx';
import { Download, type Material } from './Download.tsx';
import { searchOf, wayOf } from './way.ts';

export interface Shown {
    /** semitones from the recording's key, −6…6 */
    tone: number;
    /** the fret the capo is on where no way of the arrangement has it (capo.ts); 0: none, or that way's */
    capo: number;
    /** null: as they are written */
    alteration: NoteAlteration | null;
    /** Cb as B, C## as D */
    simple: boolean;
    degrees: boolean;
}
export const asRecorded: Shown = { tone: 0, capo: 0, alteration: null, simple: false, degrees: false };

const LAST_FRET = 11;
/** The same key within half an octave of the recording's. */
const near = (semitones: number) => ((semitones % 12) + 18) % 12 - 6;

/** By how many semitones the chords are moved in the end: with a capo, those the fingers take. */
const movedBy = ({ tone, capo }: Shown) => near(tone - capo);

/** The chords as they are played. */
export function settingsOf(shown: Shown): RepresentationSettings {
    const { alteration, simple, degrees } = shown;
    return new RepresentationSettings(
        { transpose: movedBy(shown), alteration },
        { showDegrees: degrees, chordSuperscripts: true, showNotesAsWritten: alteration === null && !simple, simplifyDoubles: simple },
    );
}

/** A key of a calculator: a minus, a plus; with how far the chords are moved its way, when they are: −3, +2. */
function Key({ of, by }: { of: 'minus' | 'plus'; by: number }) {
    if (of === 'plus' ? by > 0 : by < 0) return <span className="named calc-key moved">{of === 'plus' ? '+' : '−'}{Math.abs(by)}</span>;
    return <span className="named calc-key"><svg viewBox="0 0 16 16" aria-hidden="true"><path d={of === 'plus' ? 'M8 3v10M3 8h10' : 'M3 8h10'} /></svg></span>;
}

export function Tools({ shown, onShow, capo, onCapo, tonality, own, chords, title, material }: {
    shown: Shown;
    onShow: (shown: Shown) => void;
    /** the fret the capo is on, chosen here or as a way of the arrangement */
    capo: number;
    onCapo: (fret: number) => void;
    /** the recording's key ("F#m") */
    tonality: string | null;
    /** the buttons of the arrangement and of the open view (Easier.tsx, OwnTools.tsx), after the signs */
    own: ReactNode;
    chords: () => readonly string[];
    title: string;
    material: Material;
}) {
    const { t } = useTranslation();
    const [open, setOpen] = useState<{ what: 'tone' | 'signs' | 'circle' | 'share' | 'download'; anchor: HTMLElement } | null>(null);
    const close = () => setOpen(null);
    const button = (what: NonNullable<typeof open>['what'], label: string, sign: ReactNode, { changed = false, named = true } = {}) => (
        <button type="button" className={open?.what === what || changed ? 'tool on' : 'tool'} aria-expanded={open?.what === what} aria-label={label} title={label}
            onClick={(event: MouseEvent<HTMLButtonElement>) => setOpen(open?.what === what ? null : { what, anchor: event.currentTarget })}>{sign}{named && <span className="named">{label}</span>}</button>
    );
    const pop = (what: NonNullable<typeof open>['what'], label: string, width: number, inside: () => ReactNode) => (
        <Popover anchor={open?.what === what ? open.anchor : null} onClose={close} width={width} label={label}>{open?.what === what && inside()}</Popover>
    );

    const moved = movedBy({ ...shown, capo });
    // the key it sounds in, whatever the capo
    const name = tonality && SheetKey.parse(tonality).shown(settingsOf({ ...shown, capo: 0 })).name;
    const written = (alteration: NoteAlteration | null, sign: 'flat' | 'sharp' | 'clef', name: string) => (
        <MenuItem on={shown.alteration === alteration} onClick={() => { onShow({ ...shown, alteration }); close(); }}><span className="with-sign"><Accidental of={sign} />{name}</span></MenuItem>
    );

    return (
        <div className="tools">
            {button('tone', capo > 0 ? `${t('key')}, ${t('capoOn', { fret: capo })}` : t('key'), <span className="key-sign"><Key of="minus" by={moved} /><b className="sign">{name ?? '♪'}</b><Key of="plus" by={moved} /></span>, { named: false })}
            {button('signs', t('signs'), <b className="sign">♭♯</b>, { changed: shown.alteration !== null || shown.simple })}
            {own}
            <button type="button" className={shown.degrees ? 'tool on' : 'tool'} aria-pressed={shown.degrees} aria-label={t('degrees')} title={t('degrees')}
                onClick={() => onShow({ ...shown, degrees: !shown.degrees })}><Sign of="degrees" /><span className="named">{t('degrees')}</span></button>
            {button('circle', t('circle'), <Sign of="circle" />)}
            {button('share', t('share'), <Sign of="share" />)}
            {button('download', t('download'), <Sign of="download" />)}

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
                        <button type="button" aria-label={t('capoLess')} disabled={capo === 0} onClick={() => onCapo(capo - 1)}>−</button>
                        <b>{capo}</b>
                        <button type="button" aria-label={t('capoMore')} disabled={capo >= LAST_FRET} onClick={() => onCapo(capo + 1)}>+</button>
                    </span>
                    {(shown.tone !== 0 || capo !== 0) && <button type="button" className="tool-back" onClick={() => { onShow({ ...shown, tone: 0 }); onCapo(0); }}>{t('toneBack')}</button>}
                </div>
            ))}
            {pop('signs', t('signs'), 260, () => (
                <>
                    {written(NoteAlteration.Flat, 'flat', t('flats'))}
                    {written(NoteAlteration.Sharp, 'sharp', t('sharps'))}
                    {written(null, 'clef', t('signsProper'))}
                    <hr />
                    <MenuItem check on={shown.simple} sub="Cb → B" onClick={() => onShow({ ...shown, simple: !shown.simple })}>{t('simplify')}</MenuItem>
                </>
            ))}
            {pop('circle', t('circle'), 340, () => <CircleOfFifths chords={chords()} onPlayed={() => undefined} />)}
            {pop('share', t('share'), 320, () => <Share title={title} />)}
            {pop('download', t('download'), 460, () => <Download {...material} onClose={close} />)}
        </div>
    );
}

function Share({ title }: { title: string }) {
    const { t } = useTranslation();
    const [copied, setCopied] = useState(false);
    const link = location.origin + location.pathname + searchOf(wayOf(new URLSearchParams(location.search)));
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
