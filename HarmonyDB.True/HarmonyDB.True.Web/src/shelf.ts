// What True takes from the shelf's web (HarmonyDB.Shelf.Web/src) for its pages as the server makes them too: the chord
// sheet's drawing — the sheet's classes, their making from what the API sends, the styles the chords' places over their words
// rest on, the light of what sounds — and small pieces of the interface. The player and the other views, a browser's only,
// are taken in song/work.tsx. The image gets the shelf's files from the build context "shelf-web" (docker/Dockerfile).

import type { components, paths } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/api/schema';
import '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/chords/chords.css';

export { sheetFromApi } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/chords/sheet';
export { keepApart } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/chords/apart';
export { SheetLight, followTime } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/chords/time';
export { ChordsViewProvider } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/chords/view';
export { CircleOfFifths } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/chords/CircleOfFifths';
export { NodeHtml, RepresentationSettings, SheetKey } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/lib/representations';
export { NoteAlteration } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/lib/common/HarmonyDB.Common/NoteAlteration';
export { MenuItem, Popover } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/kit/Popover';
export { Qr } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/kit/Qr';
export { PlayerShell, Ring, WaitBox } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/player/PlayerShell';

export type Schemas = components['schemas'];

/** What the API answers a GET of this address with. */
export type Got<Address extends keyof paths> = paths[Address] extends { get: { responses: { 200: { content: { 'application/json': infer Answer } } } } } ? Answer : never;
