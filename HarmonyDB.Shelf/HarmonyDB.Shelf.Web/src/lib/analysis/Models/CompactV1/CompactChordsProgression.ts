import { BinaryWriter } from '../../../common/dotnet/BinaryIO';
import type { ISearchableChordsProgression } from '../Interfaces/ISearchableChordsProgression';
import { CompactHarmonyMovementsSequence } from './CompactHarmonyMovementsSequence';

/** BinaryData is a Uint8Array here. */
export class CompactChordsProgression implements ISearchableChordsProgression {
    constructor(init: { harmonySequenceLength: number; extendedHarmonyMovementsSequences: readonly CompactHarmonyMovementsSequence[] }) {
        this.harmonySequenceLength = init.harmonySequenceLength;
        this.extendedHarmonyMovementsSequences = init.extendedHarmonyMovementsSequences;
    }

    readonly harmonySequenceLength: number;

    readonly extendedHarmonyMovementsSequences: readonly CompactHarmonyMovementsSequence[];

    serialize(): Uint8Array {
        const writer = new BinaryWriter();
        writer.writeInt32(this.harmonySequenceLength);
        writer.writeInt32(this.extendedHarmonyMovementsSequences.length);
        for (const extendedHarmonyMovementsSequence of this.extendedHarmonyMovementsSequences) {
            writer.writeInt32(extendedHarmonyMovementsSequence.firstMovementFromIndex);
            writer.writeByte(extendedHarmonyMovementsSequence.firstRoot);
            writer.writeInt32(extendedHarmonyMovementsSequence.movements.length);
            for (const compactHarmonyMovement of extendedHarmonyMovementsSequence.movements) {
                writer.writeByte(compactHarmonyMovement.rootDelta);
                writer.writeByte(compactHarmonyMovement.fromType);
                writer.writeByte(compactHarmonyMovement.toType);
            }
        }

        return writer.toArray();
    }
}
