// What is told about the song: Markdown, in the languages it is written in. Three blocks of code in it are drawings: guitar
// fingerings, bars of the song's own score, other music (HarmonyDB.Source.Api.Model's Commentary says how they are written).
// It speaks of the recording, so its music stays in the recording's key.

import { Children, isValidElement, useMemo, type ReactNode } from 'react';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useQuery } from '@tanstack/react-query';
import { api, call, type Schemas } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/api/client';
import { useAnalysis, type Score } from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/data/analysis';
import ScoreView from '../../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/ScoreView';
import { ChordsViewProvider, RepresentationSettings } from '../shelf.ts';
import { languages } from '../languages.ts';
import { language } from '../words.ts';
import { excerptOf } from './excerpt.ts';
import { Fingerings, readFingerings } from './Fingerings.tsx';

type Told = Schemas['SourceV2CommentaryText'];

export function commentaryQuery(chordsId: string) {
    return {
        queryKey: ['commentary', chordsId],
        queryFn: () => call(api.GET('/api/chords/{id}', { params: { path: { id: chordsId }, query: { kinds: 'commentary' } } })),
        staleTime: Infinity,
    };
}

/** The text in the language chosen; none chosen, in the reader's; not written in it, the first. */
export const toldIn = (texts: readonly Told[], chosen: string | null): Told => texts.find(one => one.language === (chosen ?? language)) ?? texts[0]!;

const asRecorded = new RepresentationSettings();

function Bars({ text, score, zoom }: { text: string; score: Score | null; zoom: number }) {
    const [, from, to] = /^bars\s+(\d+)(?:\s*[-–]\s*(\d+))?\s*$/m.exec(text) ?? [];
    const excerpt = useMemo(() => {
        const parts = [...text.matchAll(/^part\s+(.+?)\s*$/gm)].map(([, name]) => name!);
        return score && from ? excerptOf(score, Number(from), Number(to ?? from), parts) : null;
    }, [score, from, to, text]);
    return excerpt ? <ScoreView score={excerpt} zoom={zoom} tone={0} excerpt={Number(from)} /> : <pre>{text}</pre>;
}

function Music({ text, zoom }: { text: string; zoom: number }) {
    const score = useMemo<Score>(() => ({ musicXml: text }), [text]);
    return <ScoreView score={score} zoom={zoom} tone={0} excerpt={1} />;
}

export function Commentary({ chordsId, zoom, chosen, onChoose, waiting, failed }: {
    chordsId: string; zoom: number; chosen: string | null; onChoose: (language: string) => void; waiting: ReactNode; failed: ReactNode;
}) {
    const told = useQuery(commentaryQuery(chordsId)), analysis = useAnalysis(chordsId);
    const score = analysis.data?.content?.score ?? null;
    const components = useMemo<Components>(() => ({
        // (the page's own heading is the song's name)
        h1: 'h2', h2: 'h3', h3: 'h4', h4: 'h5', h5: 'h6',
        // (the words of an item before the list in it are a piece of their own: a page may end after them)
        li: ({ children }) => {
            const all = Children.toArray(children), list = all.findIndex(one => isValidElement(one) && (one.type === 'ul' || one.type === 'ol'));
            return <li>{list > 0 ? <><div className="told-line">{all.slice(0, list)}</div>{all.slice(list)}</> : children}</li>;
        },
        table: ({ children }) => <div className="told-table"><table>{children}</table></div>,
        pre: ({ node, children }) => {
            const code = node?.children[0];
            if (code?.type !== 'element') return <pre>{children}</pre>;
            const kind = String((code.properties.className as string[] | undefined)?.[0] ?? '').replace('language-', '');
            const inside = code.children[0], text = inside?.type === 'text' ? inside.value.trim() : '';
            const fingerings = kind === 'fingering' ? readFingerings(text) : null;
            if (fingerings) return <Fingerings all={fingerings} />;
            if (kind === 'score') return <Bars text={text} score={score} zoom={zoom} />;
            if (kind === 'musicxml') return <Music text={text} zoom={zoom} />;
            return <pre>{children}</pre>;
        },
    }), [score, zoom]);

    if (told.isError || analysis.isError) return failed;
    const texts = told.data?.content?.commentary?.texts;
    if (!texts || !analysis.data) return waiting;
    const shown = toldIn(texts, chosen);
    return (
        <ChordsViewProvider value={asRecorded}>
            {texts.length > 1 && (
                <div className="seg told-in">
                    {texts.map(one => (
                        <button type="button" key={one.language} lang={one.language} className={one === shown ? 'on' : undefined} aria-pressed={one === shown} onClick={() => onChoose(one.language)}>
                            {languages.find(known => known.code === one.language)?.name ?? one.language}
                        </button>
                    ))}
                </div>
            )}
            <article className="told" lang={shown.language}><Markdown key={shown.language} remarkPlugins={[remarkGfm]} components={components}>{shown.markdown}</Markdown></article>
        </ChordsViewProvider>
    );
}
