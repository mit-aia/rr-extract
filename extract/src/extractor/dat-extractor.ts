/**
 * DatFrame represents a single extracted frame from a .DAT file.
 */
export interface DatFrame {
  width: number;
  height: number;
  data: Buffer;
  offset: number;
}

/**
 * DatExtractor
 *
 * Mature implementation of the Road Rash .DAT file parser.
 * Extracts individual frame data while preserving original dimensions and pixel indices.
 */
export class DatExtractor {
  private buffer: Buffer;

  constructor(buffer: Buffer) {
    if (!Buffer.isBuffer(buffer)) {
      throw new Error("DatExtractor requires a Buffer as input.");
    }
    this.buffer = buffer;
  }

  /**
   * Parses the DAT buffer and returns an array of frame objects.
   * Each frame contains the raw pixel data, dimensions, and its original offset.
   *
   * @returns {DatFrame[]} Array of frame objects
   */
  public extract(): DatFrame[] {
    const frames: DatFrame[] = [];
    let offset = 0;

    while (offset < this.buffer.length - 2) {
      const width = this.buffer[offset];
      const height = this.buffer[offset + 1];

      // Skip padding/alignment bytes:
      // - Skip if width OR height is zero (not just both)
      // - Skip if dimensions are unreasonably large (likely garbage data)
      if (width === 0 || height === 0 || width > 200 || height > 200) {
        offset++;
        continue;
      }

      const dataSize = width * height;

      // Safety break for corrupted headers or EOF junk
      if (offset + 2 + dataSize > this.buffer.length) {
        break;
      }

      // Extract raw pixel data without any modifications (no palette application)
      const data = Buffer.alloc(dataSize);
      this.buffer.copy(data, 0, offset + 2, offset + 2 + dataSize);

      frames.push({
        width,
        height,
        data,
        offset, // original offset in file for referencing
      });

      // Move to next potential frame header
      offset += 2 + dataSize;
    }

    return frames;
  }
}
