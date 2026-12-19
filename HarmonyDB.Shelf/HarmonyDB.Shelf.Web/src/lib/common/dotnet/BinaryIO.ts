// BinaryWriter over a MemoryStream: little-endian.

export class BinaryWriter {
    private buffer = new Uint8Array(64);
    private view = new DataView(this.buffer.buffer);
    private length = 0;

    private ensure(extra: number): void {
        if (this.length + extra <= this.buffer.length) return;
        let capacity = this.buffer.length * 2;
        while (capacity < this.length + extra) capacity *= 2;
        const buffer = new Uint8Array(capacity);
        buffer.set(this.buffer.subarray(0, this.length));
        this.buffer = buffer;
        this.view = new DataView(buffer.buffer);
    }

    writeByte(value: number): void {
        this.ensure(1);
        this.buffer[this.length++] = value & 0xff;
    }

    writeInt32(value: number): void {
        this.ensure(4);
        this.view.setInt32(this.length, value, true);
        this.length += 4;
    }

    /** MemoryStream.ToArray(). */
    toArray(): Uint8Array {
        return this.buffer.slice(0, this.length);
    }
}
