// The tabs: one of the score's guitars or basses with the string and the fret of every note (tabs.ts), drawn, lit and
// played from as the score is (ScoreView.tsx). Above it, what to hold the instrument like: its tuning, its capo — which
// may be put elsewhere, the frets then counted anew —, and what else is written with the tab: its notes, the words.

import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Score } from '../../../data/analysis';
import { scorePartNames, usePartName } from '../../partNames';
import type { Arrangement } from '../arrangement/read';
import ScoreView from '../ScoreView';
import { chosen } from './chosen';
import { BASS, GUITAR } from './strings';
import { stringParts, tabbed, type Tabbed } from './tabs';
import { waysOf } from './ways';

/** What is written with the tab, for any song, in this browser. */
const KEPT = 'tabs';
interface Kept { notes: boolean; words: boolean }
function kept(): Kept {
    try {
        return { notes: false, words: false, ...JSON.parse(localStorage.getItem(KEPT) ?? '{}') as Partial<Kept> };
    } catch {
        // (a browser that keeps nothing)
        return { notes: false, words: false };
    }
}
const HIGHEST = 7;
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const named = (strings: readonly number[]) => strings.map(open => NAMES[open % 12]).join(' ');

/** The page's own capo, where it has one: the fret it is on (0: none chosen), and how it is put elsewhere. */
export interface PageCapo { fret: number; put: (fret: number) => void }

/** The part the page's address names (null: none), and how it is named there. */
export interface PagePart { index: number | null; put: (index: number) => void }

export default function TabsView({ score, arrangement, zoom, tone, pageCapo, pagePart }: { score: Score; arrangement: Arrangement | null; zoom: number; tone: number; pageCapo?: PageCapo; pagePart?: PagePart }) {
    const { t } = useTranslation();
    const partName = usePartName();
    const parts = useMemo(() => stringParts(score), [score]);
    const names = useMemo(() => scorePartNames(score.musicXml, partName), [score, partName]);
    const [last, setLast] = useState(() => chosen.get(score)?.part);
    const asked = pagePart ? pagePart.index : last, part = parts.find(one => one.index === asked) ?? parts[0];
    const [own, setOwn] = useState<number | null>(() => chosen.get(score)?.capo ?? null);
    const [{ notes, words }, setWith] = useState(kept);
    const [made, setMade] = useState<Tabbed | null>(null);
    const ways = useMemo(() => waysOf(arrangement), [arrangement]);
    const sung = useMemo(() => score.musicXml.includes('<lyric'), [score]);

    const choose = (index: number) => {
        chosen.set(score, { part: index });
        setLast(index);
        pagePart?.put(index);
        setOwn(null);
    };
    const put = (fret: number) => {
        // (none is told here: on the page it is as none chosen, and the tab is then for the one that suits it)
        const here = pageCapo && fret ? null : fret;
        chosen.set(score, { part: part!.index, capo: here });
        setOwn(here);
        pageCapo?.put(fret);
    };
    const capo = part?.kind === 'guitar' ? pageCapo?.fret || own : null;
    const write = (next: Kept) => {
        setWith(next);
        try {
            localStorage.setItem(KEPT, JSON.stringify(next));
        } catch {
            // until the page closes
        }
    };
    const rewrite = useCallback((xml: string) => {
        const tab = tabbed(xml, part!, { tone, capo, notes, words, ways, times: score.times });
        setMade(tab);
        return tab.xml;
    }, [part, tone, capo, notes, words, ways, score]);

    if (!part) return <p className="muted">{t('analysis.tabs.none')}</p>;
    const neck = made?.neck, usual = part.kind === 'guitar' ? GUITAR : BASS;
    return (
        <div className="an-tabs">
            <div className="chips">
                {parts.length > 1 && parts.map(one => (
                    <button type="button" key={one.index} className={one === part ? 'chip on' : 'chip'} aria-pressed={one === part} onClick={() => choose(one.index)}>{names[one.index]}</button>
                ))}
                {parts.length > 1 && <span className="an-tabsgap" />}
                <button type="button" className={notes ? 'chip on' : 'chip'} aria-pressed={notes} onClick={() => write({ notes: !notes, words })}>{t('analysis.tabs.notes')}</button>
                {sung && <button type="button" className={words ? 'chip on' : 'chip'} aria-pressed={words} onClick={() => write({ notes, words: !words })}>{t('analysis.tabs.words')}</button>}
            </div>
            <p className="an-tabsneck">
                {neck && <span>{t('analysis.tabs.tuning')}: {String(neck.strings) === String(usual) ? `${t('analysis.tabs.usual')} (${named(neck.strings)})` : <b>{named(neck.strings)}</b>}</span>}
                {neck && part.kind === 'guitar' && (
                    <label className={neck.capo ? 'on' : ''}>
                        {t('analysis.tabs.capo')}{' '}
                        <select value={neck.capo} onChange={e => put(Number(e.target.value))}>
                            {Array.from({ length: Math.max(HIGHEST, neck.capo) + 1 }, (_, fret) => <option key={fret} value={fret}>{fret || t('analysis.tabs.noCapo')}</option>)}
                        </select>
                    </label>
                )}
                {made && !made.told && <span className="muted">{t('analysis.tabs.placed')}</span>}
                {!!made?.lost && <span className="muted">{t('analysis.tabs.lost', { count: made.lost })}</span>}
            </p>
            <ScoreView score={score} zoom={zoom} tone={tone} hiddenParts={NONE} rewrite={rewrite} />
        </div>
    );
}
const NONE: ReadonlySet<number> = new Set();
