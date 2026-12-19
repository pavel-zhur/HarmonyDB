// GetHashCode of the .NET number types: they hash exactly as in .NET.

/** long.GetHashCode: (int)value ^ (int)(value >> 32). */
export function int64HashCode(value: number): number {
    const v = BigInt.asIntN(64, BigInt(value));
    return Number(BigInt.asIntN(32, v) ^ BigInt.asIntN(32, v >> 32n));
}

/** long.GetHashCode for a value already held as 64-bit ticks. */
export function bigInt64HashCode(value: bigint): number {
    const v = BigInt.asIntN(64, value);
    return Number(BigInt.asIntN(32, v) ^ BigInt.asIntN(32, v >> 32n));
}

const floatView = new DataView(new ArrayBuffer(4));

/** float.GetHashCode: the bits, with 0/-0 and all NaNs normalized. */
export function singleHashCode(value: number): number {
    floatView.setFloat32(0, value);
    let bits = floatView.getInt32(0);
    // NaNs and zeros only, as .NET 9's float.GetHashCode (an infinity keeps its sign).
    if ((((bits - 1) & 0x7fffffff) >>> 0) >= 0x7f800000) {
        bits &= 0x7f800000;
    }
    return bits;
}

