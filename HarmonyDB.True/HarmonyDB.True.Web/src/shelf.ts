// What True takes from the shelf's web (HarmonyDB.Shelf.Web/src): the chord sheet's drawing — the sheet's classes,
// their making from what the API sends, and the styles the chords' places over their words rest on. Only what has no
// dependencies of its own; the image gets these files from the build context "shelf-web" (docker/Dockerfile).

import type { components, paths } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/api/schema';
import '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/chords/chords.css';

export { sheetFromApi } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/chords/sheet';
export { RepresentationSettings } from '../../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/lib/representations';

export type Schemas = components['schemas'];

/** What the API answers a GET of this address with. */
export type Got<Address extends keyof paths> = paths[Address] extends { get: { responses: { 200: { content: { 'application/json': infer Answer } } } } } ? Answer : never;
