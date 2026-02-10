import * as fs from "fs";
import * as path from "path";

export interface TrackSegment {
  curve: number;
  elevation: number;
}

export interface TrackObject {
  spriteId: number;
  xOffset: number;
  distance: number;
}

export interface TrackData {
  name: string;
  segments: TrackSegment[];
  objects: TrackObject[];
}

/**
 * TrackParser
 *
 * Synthesizes extracted track fragments (LEC, DLS, etc.) into a unified JSON format.
 * Modeled after track_parser.js.
 */
export class TrackParser {
  private baseDir: string;
  private trackName: string;

  constructor(baseDir: string, trackName: string) {
    this.baseDir = baseDir;
    this.trackName = trackName;
  }

  public parse(): TrackData {
    const track: TrackData = {
      name: this.trackName,
      segments: [],
      objects: [],
    };

    const allFiles = this.getAllFiles(this.baseDir);

    // Filter for .raw files (our extraction format)
    const rawFiles = allFiles.filter((f) => f.toLowerCase().endsWith(".raw"));

    console.log(
      `Scanning ${rawFiles.length} raw files in ${this.trackName}...`,
    );

    rawFiles.forEach((f) => {
      const buffer = fs.readFileSync(f);

      // 1. Check for Segment Data (TULP)
      if (buffer.indexOf(Buffer.from("TULP")) !== -1) {
        const data = this.parseLec(buffer);
        if (data.length > 0) {
          const normalized = data.map((s) => ({
            curve: s.curve / 1024,
            elevation: s.hill / 1024,
          }));
          track.segments.push(...normalized);
        }
      }

      // 2. Check for Object Data (DLSR, MSRR, NALR, LIHR)
      const objData = this.parseObjectHeader(buffer);
      if (objData.length > 0) {
        track.objects.push(...objData);
        console.log(
          `  Found ${objData.length} objects in ${path.basename(f)} (Format: ${this.getSignature(buffer)})`,
        );
      }
    });

    return track;
  }

  private getAllFiles(dir: string, fileList: string[] = []): string[] {
    if (!fs.existsSync(dir)) return fileList;

    const files = fs.readdirSync(dir);
    files.forEach((file) => {
      const filePath = path.join(dir, file);
      if (fs.statSync(filePath).isDirectory()) {
        this.getAllFiles(filePath, fileList);
      } else {
        fileList.push(filePath);
      }
    });
    return fileList.sort();
  }

  private getSignature(buffer: Buffer): string {
    if (buffer.length < 4) return "NONE";
    return buffer.slice(0, 4).toString("ascii");
  }

  private parseObjectHeader(buffer: Buffer): TrackObject[] {
    if (buffer.length < 8) return [];

    const sig = this.getSignature(buffer);
    // DLSR = City, MSRR = Napa, NALR = Medly/Canyn, LIHR = Hiway
    const VALID_SIGS = ["DLSR", "MSRR", "NALR", "LIHR"];

    if (!VALID_SIGS.includes(sig)) return [];

    // Header Format: [SIG: 4 bytes] [OFFSET: 4 bytes (UInt32LE)]
    const dataOffset = buffer.readUInt32LE(4);

    if (dataOffset <= 8 || dataOffset >= buffer.length) {
      return [];
    }

    return this.parseDls(buffer, dataOffset);
  }

  private parseLec(buffer: Buffer): { curve: number; hill: number }[] {
    const data: { curve: number; hill: number }[] = [];
    const tulpSig = Buffer.from("TULP");
    const offset = buffer.indexOf(tulpSig);

    if (offset !== -1) {
      // TULP tag found. Format: [TULP][len][unknown][data...]
      // Skip signature (4) + length/meta (8) = 12 bytes
      const dataStart = offset + 12;

      // Read chunks of 4 bytes (Int16 curve, Int16 hill)
      for (let i = dataStart; i < buffer.length - 4; i += 4) {
        const curve = buffer.readInt16LE(i);
        const hill = buffer.readInt16LE(i + 2);

        // Basic sanity check to ignore garbage/padding
        if (Math.abs(curve) < 32000 && Math.abs(hill) < 32000) {
          data.push({ curve, hill });
        }
      }
    }
    return data;
  }

  private parseDls(buffer: Buffer, startOffset: number): TrackObject[] {
    const objects: TrackObject[] = [];
    // Basic heuristic scan for object structures of 8 bytes
    // [ID: 2 bytes] [X Offset: 2 bytes] [Distance/Z: 4 bytes]

    if (startOffset >= buffer.length) return [];

    for (let i = startOffset; i < buffer.length - 8; i += 8) {
      const spriteId = buffer.readUInt16LE(i);
      const xOffset = buffer.readInt16LE(i + 2);
      const distance = buffer.readInt32LE(i + 4);

      // Sanity filter for IDs
      if (spriteId > 0 && spriteId < 5000) {
        objects.push({ spriteId, xOffset, distance });
      }
    }
    return objects;
  }
}
