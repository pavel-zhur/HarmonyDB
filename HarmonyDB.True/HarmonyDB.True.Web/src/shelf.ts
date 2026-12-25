// What True takes from the shelf's web (HarmonyDB.Shelf.Web/src) for its pages as the server makes them too: the page of an
// arrangement, the text with chords made of it, and small pieces of the interface. The player and the other views, a browser's only,
// are taken in song/work.tsx. The image gets the shelf's files from the build context "shelf-web" (docker/Dockerfile).

import type { components, paths } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/api/schema';

export { ArrangementPage } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/arrangement/ArrangementPage';
export { sheetOf } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/arrangement/sheet';
export { asWritten, behindCapo, chosen, type Way } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/analysis/views/arrangement/wayOf';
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
