// The tabs: one of the score's guitars or basses with the string and the fret of every note (tabs.ts), drawn, lit and
// played from as the score is (ScoreView.tsx). Above it, what to hold the instrument like: its tuning, its capo — which
// may be put elsewhere, the frets then counted anew —, and what else is written with the tab: its notes, the words.

import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Score } from '../../../data/analysis';
import { scorePartNames, usePartName } from '../../partNames';
import { orderOf, timeOf, type Arrangement, pitchOf } from '../arrangement/read';
import ScoreView from '../ScoreView';
import { BASS, GUITAR } from './strings';
import { stringParts, tabbed, type ChordsWay, type Tabbed } from './tabs';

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
/** The part and the capo chosen for a song, while the page stands. */
const chosen = new WeakMap<Score, { part?: number; capo?: number | null }>();

const HIGHEST = 7;
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const named = (strings: readonly number[]) => strings.map(open => NAMES[open % 12]).join(' ');

/** The ways the recording's chords are taken on the guitar, as the arrangement tells them. */
function waysOf(arrangement: Arrangement | null): ChordsWay[] {
    const variant = arrangement?.variants[0];
    if (!arrangement || !variant) return [];
    return variant.fingerings.filter(one => one.instrument === 'guitar' && !one.transpose).map(({ id, tuning, capo, shapes }) => {
        const chords = [...variant.chords].sort((a, b) => orderOf(a.place) - orderOf(b.place)).map(chord => {
            const shape = shapes[chord.shapes[id] ?? ''];
            return { time: timeOf(arrangement, chord.place), frets: shape ? shape.map(fret => (fret < 0 ? -1 : fret + capo)) : null };
        });
        const shapeAt = (seconds: number) => {
            let from = 0, to = chords.length;
            while (from < to) {
                const middle = (from + to) >> 1;
                if (chords[middle]!.time <= seconds) from = middle + 1;
                else to = middle;
            }
            return chords[from - 1]?.frets ?? null;
        };
        return { strings: tuning.map(pitchOf), capo, shapeAt };
    });
}

/** The page's own capo, where it has one: the fret it is on (0: none chosen), and how it is put elsewhere. */
export interface PageCapo { fret: number; put: (fret: number) => void }

export default function TabsView({ score, arrangement, zoom, tone, pageCapo }: { score: Score; arrangement: Arrangement | null; zoom: number; tone: number; pageCapo?: PageCapo }) {
    const { t } = useTranslation();
    const partName = usePartName();
    const parts = useMemo(() => stringParts(score), [score]);
    const names = useMemo(() => scorePartNames(score.musicXml, partName), [score, partName]);
    const [part, setPart] = useState(() => parts.find(one => one.index === chosen.get(score)?.part) ?? parts[0]);
    const [own, setOwn] = useState<number | null>(() => chosen.get(score)?.capo ?? null);
    const [{ notes, words }, setWith] = useState(kept);
    const [made, setMade] = useState<Tabbed | null>(null);
    const ways = useMemo(() => waysOf(arrangement), [arrangement]);
    const sung = useMemo(() => score.musicXml.includes('<lyric'), [score]);

    const choose = (next: { part?: number; capo?: number | null }) => {
        chosen.set(score, { ...chosen.get(score), ...next });
        if ('part' in next) setPart(parts.find(one => one.index === next.part));
        setOwn(next.capo ?? null);
    };
    const put = (fret: number) => {
        // (none is told here: on the page it is as none chosen, and the tab is then for the one that suits it)
        choose({ capo: pageCapo && fret ? null : fret });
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
                    <button type="button" key={one.index} className={one === part ? 'chip on' : 'chip'} aria-pressed={one === part} onClick={() => choose({ part: one.index, capo: null })}>{names[one.index]}</button>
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
