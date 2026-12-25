// What changes at a place, told: each thing as musicians write it, with its name beside.

import type { ReactNode } from 'react';

export interface Fact { value?: ReactNode; words: string }

export function Facts({ all }: { all: Fact[] }) {
    return (
        <dl className="ar-facts">
            {all.map(({ value, words }) => (
                <div key={words}>
                    {value !== undefined && <dt>{value}</dt>}
                    <dd>{words}</dd>
                </div>
            ))}
        </dl>
    );
}

/** One number over the other, as at the beginning of a staff: 4/4, 3+2/8. */
export function Meter({ of }: { of: string }) {
    const [over, under] = of.split('/');
    return <span className="ar-meter"><span>{over}</span><span>{under}</span></span>;
}

/** Two notes under one beam, or under two. */
export function Beamed({ beams }: { beams: 1 | 2 }) {
    return (
        <svg className="ar-beamed" viewBox="0 0 28 26" aria-hidden="true">
            <path d="M8.4 20V3.5M23.4 20V3.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d={beams === 1 ? 'M7.6 2.5h16.6v3.6H7.6z' : 'M7.6 2.5h16.6v3H7.6zM7.6 7.5h16.6v3H7.6z'} fill="currentColor" />
            <ellipse cx="5.2" cy="20.5" rx="4.1" ry="3" transform="rotate(-20 5.2 20.5)" fill="currentColor" />
            <ellipse cx="20.2" cy="20.5" rx="4.1" ry="3" transform="rotate(-20 20.2 20.5)" fill="currentColor" />
        </svg>
    );
}
