// What of the player stands on the page from its first moment, before the player itself is loaded: the bar with its
// button, which says how much of the recording has come; and, in the middle of the screen, the wait of one who asked for
// sound sooner. No words of its own, nothing of the player: the caller gives them.

import type { ReactNode } from 'react';
import { Icon } from '../kit/Icon';
import './player.css';

export function PauseIcon() {
    return <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 5v14M16.5 5v14" strokeWidth="3.2" /></svg>;
}

export const percent = (part: number) => `${Math.floor(part * 100)}%`;

/** `part`: how much has come, 0…1; null: not known. `turning`: it is waited for. */
export function Ring({ part, turning }: { part: number | null; turning: boolean }) {
    return (
        <svg className={turning ? 'pl-ring turning' : 'pl-ring'} viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" r="18" pathLength="100" />
            <circle className="come" cx="20" cy="20" r="18" pathLength="100" strokeDasharray={`${turning ? Math.max(12, (part ?? 0) * 100) : (part ?? 0) * 100} 100`} />
        </svg>
    );
}

/** The button: how much has come while the recording cannot play yet; then play or pause, the rest coming around it. */
export function PlayButton({ face, part, label, onClick }: { face: 'coming' | 'play' | 'pause'; part: number | null; label: string; onClick: () => void }) {
    const coming = face === 'coming';
    return (
        <button type="button" className={coming ? 'pl-play coming' : 'pl-play'} aria-label={label} title={label} onClick={onClick}>
            {(coming || (part !== null && part < 1)) && <Ring part={part} turning={coming} />}
            {coming ? part !== null && <b>{percent(part)}</b> : face === 'pause' ? <PauseIcon /> : <Icon name="play" />}
        </button>
    );
}

/** To the section before, or the next one. */
export function SkipButton({ back = false, label, disabled, onClick }: { back?: boolean; label?: string; disabled: boolean; onClick?: () => void }) {
    return (
        <button type="button" className="pl-btn" disabled={disabled} title={label} aria-label={label} onClick={onClick}>
            <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d={back ? 'M18 6l-9 6 9 6zM6 6v12' : 'M6 6l9 6-9 6zM18 6v12'} /></svg>
        </button>
    );
}

/** The bar before the player is there. `parts`: with room for the row of the song's sections. */
export function PlayerShell({ title, sub, label, parts = false, onPlay }: { title: string; sub: ReactNode; label: string; parts?: boolean; onPlay: () => void }) {
    return (
        <div className="pl-bar">
            <div className="pl-track" />
            {parts && <div className="pl-parts" />}
            <div className="pl-row2">
                <SkipButton back disabled />
                <PlayButton face="coming" part={0} label={label} onClick={onPlay} />
                <SkipButton disabled />
                <span className="pl-info"><b>{title}</b><span>{sub}</span></span>
            </div>
        </div>
    );
}

/** Sound was asked for and has not come yet. */
export function WaitBox({ part }: { part: number | null }) {
    return (
        <div className="pl-wait" role="status">
            <Ring part={part} turning />
            {part !== null && <b>{percent(part)}</b>}
        </div>
    );
}
