// The JSON contracts of the ported representations, by the .NET full type name each contract states (the name the
// reference program looks the C# type up by).

import type { JsonContract } from '../common/dotnet/json/JsonSerializer';
import { NodeChild, NodeChord, NodeHtml, NodeLine, NodeMark, NodeNote, NodeText, Note, SheetBar, SheetKey, SheetPlace, SheetTempo, SheetTimeSignature, SheetTimes } from '../representations';

const contracts: readonly JsonContract<any>[] = [ // eslint-disable-line @typescript-eslint/no-explicit-any
    NodeChild.json, NodeChord.json, NodeHtml.json, NodeLine.json, NodeMark.json, NodeNote.json, NodeText.json, Note.json,
    SheetBar.json, SheetKey.json, SheetPlace.json, SheetTempo.json, SheetTimeSignature.json, SheetTimes.json,
];

export const modelContracts: ReadonlyMap<string, JsonContract<any>> = new Map(contracts.map(x => [x.typeName, x])); // eslint-disable-line @typescript-eslint/no-explicit-any
