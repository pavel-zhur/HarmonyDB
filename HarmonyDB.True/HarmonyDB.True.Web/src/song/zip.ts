// Files put into one archive, as they are (they are compressed already): the ZIP format, nothing packed.

const table = Uint32Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n;
});

function checksum(bytes: Uint8Array): number {
    let sum = ~0;
    for (let i = 0; i < bytes.length; i++) sum = table[(sum ^ bytes[i]!) & 255]! ^ (sum >>> 8);
    return ~sum >>> 0;
}

/** Numbers one after another, lowest byte first: [value, how many bytes]. */
function numbers(...fields: [value: number, size: 2 | 4][]): Uint8Array<ArrayBuffer> {
    const bytes = new Uint8Array(fields.reduce((sum, [, size]) => sum + size, 0)), view = new DataView(bytes.buffer);
    let at = 0;
    for (const [value, size] of fields) {
        if (size === 2) view.setUint16(at, value, true);
        else view.setUint32(at, value, true);
        at += size;
    }
    return bytes;
}

export function zip(files: { name: string; bytes: Uint8Array<ArrayBuffer> }[]): Blob {
    const parts: Uint8Array<ArrayBuffer>[] = [], list: Uint8Array<ArrayBuffer>[] = [];
    let at = 0, listed = 0;
    for (const { name, bytes } of files) {
        const named = new TextEncoder().encode(name);
        // the version it takes, names in UTF-8, not packed, no time, a day (1 January 2026), the sum, the sizes, the name's length, nothing extra
        const about: [number, 2 | 4][] = [[20, 2], [0x800, 2], [0, 2], [0, 2], [(46 << 9) | (1 << 5) | 1, 2], [checksum(bytes), 4], [bytes.length, 4], [bytes.length, 4], [named.length, 2], [0, 2]];
        parts.push(numbers([0x04034b50, 4], ...about), named, bytes);
        list.push(numbers([0x02014b50, 4], [20, 2], ...about, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]), named);
        at += 30 + named.length + bytes.length;
        listed += 46 + named.length;
    }
    return new Blob([...parts, ...list, numbers([0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [listed, 4], [at, 4], [0, 2])], { type: 'application/zip' });
}
