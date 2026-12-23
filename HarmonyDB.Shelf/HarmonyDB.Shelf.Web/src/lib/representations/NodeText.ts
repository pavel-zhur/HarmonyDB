import { htmlAttributeEncode, htmlEncode } from '../common/dotnet/html';
import { jsonClass, jsonDouble, jsonNullable, jsonProperty, jsonString, type JsonContract } from '../common/dotnet/json/JsonSerializer';
import type { StringBuilder } from '../common/dotnet/StringBuilder';
import { substring } from '../common/dotnet/text';
import type { RepresentationSettings } from './RepresentationSettings';
import type { SheetTimes } from './SheetTimes';
import { TimeAttribute } from './TimeAttribute';
import type { TraversalContext } from './TraversalContext';
import { NodeBase, type Ref } from './NodeBase';
import './internal'; // fills nodeTypes, which the base class uses

// .NET: (?<up>…)|\((?<up>…)\)|(?<up>[5oO]$)|(?<down>…) — one name used three times; here up1, up2, up3.
// .NET's \d is any Unicode decimal digit, and $ also matches before a final \n.
const beautifyPattern = /(?<up1>(b|#|-|\+)(5|6|7|9|11|13)|(5|6|7|9|11|13)(b|#|-|\+)(?!\p{Nd})|(\([^\(\)]+\)){2,})|\((?<up2>[^\(\)]+)\)|(?<up3>[5oO](?=\n?$))|(?<down>[12346789]+?)/gu;

export class NodeText extends NodeBase {
    readonly text: string;

    /** When the text (a word, the beginning of a line) is heard, in seconds from the start, when known. */
    readonly time: number | null;

    /**
     * Until when the text is heard, in seconds from the start, when known: only with its time, and not before it.
     * After it, until the next text, nothing is sung.
     */
    readonly end: number | null;

    /** `new NodeText(text) { Time = time, End = end }` */
    constructor(text: string, time: number | null = null, end: number | null = null) {
        super();
        this.text = text.replace(/\r/g, '');
        this.time = time;
        this.end = end;
    }

    override appendHtmlTo(builder: StringBuilder, representationSettings: RepresentationSettings,
        traversalContext: TraversalContext): void {
        if (traversalContext.isInsideChord) {
            builder.append(representationSettings.chordSuperscripts ? this.beautify(this.text) : htmlEncode(this.text));
            return;
        }

        const moment = this.moment(traversalContext.times);
        if (moment !== null) {
            builder.append(`<span ${TimeAttribute.format(moment)}${this.end !== null ? ` ${TimeAttribute.formatEnd(this.end)}` : ''}>`);
            builder.append(htmlEncode(this.text));
            builder.append('</span>');
            return;
        }

        builder.append(htmlEncode(this.text));
    }

    /** internal: a text's end stands only with its time, and not before it. */
    checkEnd(): void {
        if (this.end !== null && !(this.time !== null && this.end >= this.time)) {
            throw new Error('A text\'s end may only stand with its time, and not before it.');
        }
    }

    private beautify(text: string): string {
        return text.replace(beautifyPattern, (value: string, ...args: unknown[]) => {
            const groups = args[args.length - 1] as Record<string, string | undefined>;
            const up = groups.up1 ?? groups.up2 ?? groups.up3;
            if (up !== undefined) {
                return `<sup>${htmlEncode(up)}</sup>`;
            }

            if (groups.down !== undefined) {
                return `<sub>${htmlEncode(groups.down)}</sub>`;
            }

            return htmlEncode(value)!;
        });
    }

    override appendChordsTo(): void {
    }

    override appendLyricsTo(builder: StringBuilder): void {
        builder.append(this.text);
    }

    override appendHtmlAttributeTo(builder: StringBuilder): void {
        builder.append(htmlAttributeEncode(this.text));
    }

    override appendOneShelfTo(builder: StringBuilder, _representationSettings: RepresentationSettings,
        _isBold: boolean, owesWhitespace: Ref<boolean>, alreadyChordLine: boolean): void {
        // The ">" of a line of chords stands in its first column, and "<" and ">" of a chord in the line in the spaces
        // around it: a space owed to them is taken from the text. A single space between two chords stays (they would
        // run together); at the start of a line of chords nothing stands before it.
        const lineStart = alreadyChordLine && builder.length > 0 && builder.charAt(builder.length - 1) === '>';
        if (owesWhitespace.value && this.text.startsWith(' ') && (this.text.length > 1 || lineStart)) {
            builder.append(substring(this.text, 1));
            owesWhitespace.value = false;
        } else {
            builder.append(this.text);
        }
    }

    override shallowClone(): NodeBase {
        return new NodeText(this.text, this.time, this.end);
    }

    override moment(_times: SheetTimes | null): number | null {
        return this.time;
    }

    static readonly json: JsonContract<NodeText> = jsonClass<NodeText>('HarmonyDB.Common.Representations.OneShelf.NodeText', init => new NodeText(init.text as string, (init.time ?? null) as number | null, (init.end ?? null) as number | null), () => [
        jsonProperty('Text', jsonString),
        jsonProperty('Time', jsonNullable(jsonDouble), { ignoreWhenWritingNull: true }),
        jsonProperty('End', jsonNullable(jsonDouble), { ignoreWhenWritingNull: true }),
    ]);
}
