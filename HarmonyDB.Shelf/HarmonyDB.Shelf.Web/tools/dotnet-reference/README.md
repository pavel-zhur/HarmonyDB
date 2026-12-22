# The ports against the real .NET

`DotnetReference` (`HarmonyDB.Shelf/DotnetReference`, beside this project) runs the C# chord library (the analysis,
the representations, and .NET's own behaviour the ports in `src/lib` reproduce) on cases and writes what they return.
`src/lib/dotnetReference/dispatch.ts` runs the same cases through the TypeScript ports, projected the same way;
`compare.ts` compares the two exactly. The reference runs on .NET 9 with invariant globalization, in Docker
(`mcr.microsoft.com/dotnet/sdk:9.0`), built from a copy of the repository inside the container (nothing is built in
the repository). Both sides run in the Europe/Berlin time zone.

## The committed check

`src/lib/dotnetReference/expected.jsonl` holds generated cases (seed 1, scale 0.5) with the .NET outputs;
`dotnetReference.test.ts` runs them with the other tests (`npm test`), without .NET. The few differences that cannot
be removed are left out there, with the reason.

To regenerate it (Docker needed), from this project's folder:

    tools/dotnet-reference/run-all.ps1 -WorkDir <work directory> -Scale 0.5 -Expected src/lib/dotnetReference/expected.jsonl

A wider run, not committed: `-Seed 7 -Scale 3` (some 10 000 cases); `report.txt` in the work directory lists every
difference.

`src/lib/common/dotnet/invariantCasing.ts` is generated from .NET's casing (`casing.ts`, from the output of the
`chars` case).
