#!/usr/bin/env ts-node
/**
 * Extract bitmaps from FAMILIES.RSC - FIXED VERSION
 * 
 * Based on hex dump analysis:
 * - Each FAM entry contains animation frames marked by SKR2 headers
 * - SKR2 header: +16=width, +20=height, +24=sprite_count
 * - Frame data is RLE-compressed (not raw indexed pixels)
 * - Actual widths: 32-64px (not fixed 128px)
 * - Typical: 10 frames per FAM entry with varying dimensions
 */

import * as fs from "fs";
import * as path from "path";
import { PNG } from "pngjs";

const decodeImplode = require("implode-decoder");

interface FamEntry {
  type: string;
  index: number;
  offset: number;
  size: number;
  data: Buffer;
}

interface PaletteColor {
  r: number;
  g: number;
  b: number;
}

interface Skr2Frame {
  index: number;
  offset: number;
  width: number;
  height: number;
  spriteCount: number;
  dataSize: number;
  nextOffset: number;
}

function parseRscFile(rscPath: string): FamEntry[] {
  const data = fs.readFileSync(rscPath);
  const entries: FamEntry[] = [];

  const fileListOffset = data.readUInt32LE(16);
  const dataOffset = data.readUInt32LE(20);
  const entryCount = Math.floor(dataOffset / 32);

  console.log(`RSC Header: ${entryCount} entries at offset ${fileListOffset + 16}`);

  let offset = fileListOffset + 16;

  for (let i = 0; i < entryCount && offset + 32 <= data.length; i++) {
    const typeRaw = data.slice(offset, offset + 4);
    const type = Array.from(typeRaw)
      .reverse()
      .map((b: number) => String.fromCharCode(b))
      .join("")
      .replace(/[^a-zA-Z0-9]/g, "")
      .trim() || "UNKN";

    const index = data.readUInt32LE(offset + 4);
    const entryDataOffset = data.readUInt32LE(offset + 8);
    const size = data.readUInt32LE(offset + 12);

    offset += 32;

    if (size === 0 || entryDataOffset === 0 || entryDataOffset + size > data.length) {
      continue;
    }

    entries.push({
      type,
      index,
      offset: entryDataOffset,
      size,
      data: data.slice(entryDataOffset, entryDataOffset + size),
    });
  }

  return entries;
}

async function decompressEntry(entry: FamEntry): Promise<Buffer | null> {
  if (entry.data.length < 16) {
    return null;
  }

  const decompressedSize = entry.data.readUInt32LE(0);
  const compressedSize = entry.data.readUInt32LE(4);

  const compressedOffset = 16;
  if (compressedOffset + compressedSize > entry.data.length) {
    return null;
  }

  const compressedData = entry.data.slice(compressedOffset, compressedOffset + compressedSize);

  return new Promise((resolve) => {
    const decoder = decodeImplode();
    const chunks: Buffer[] = [];

    decoder.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
    });

    decoder.on("end", () => {
      resolve(Buffer.concat(chunks));
    });

    decoder.on("error", () => {
      resolve(null);
    });

    decoder.write(compressedData);
    decoder.end();
  });
}

function loadPalette(palettePath: string): PaletteColor[] | null {
  try {
    const data = fs.readFileSync(palettePath);
    const palette: PaletteColor[] = [];

    for (let i = 0; i < 256 && i * 4 + 2 < data.length; i++) {
      palette.push({
        r: data[i * 4],
        g: data[i * 4 + 1],
        b: data[i * 4 + 2],
      });
    }

    return palette;
  } catch {
    return null;
  }
}

/**
 * Parse SKR2 animation frames from decompressed data
 * Structure: NARR → DFRR → BCCP → TULPL → [SKR2 frames] → ARTX
 */
function parseSkr2Frames(data: Buffer): Skr2Frame[] {
  const frames: Skr2Frame[] = [];
  
  // Find TULPL marker (or TULP) which precedes SKR2 frames
  const tulplOffset = data.indexOf(Buffer.from("TULPL", "ascii"));
  const tulpOffset = data.indexOf(Buffer.from("TULP", "ascii"));
  const startOffset = tulplOffset !== -1 ? tulplOffset : (tulpOffset !== -1 ? tulpOffset : 0);
  
  if (startOffset === -1) {
    // Try searching from beginning for SKR2 directly
    console.log("  Warning: No TULPL/TULP marker found, searching for SKR2 directly");
  }
  
  // Find all SKR2 markers
  let searchOffset = startOffset + 8; // Skip TULPL header
  const skr2Marker = Buffer.from("SKR2", "ascii");
  
  while (searchOffset < data.length - 4) {
    const skr2Offset = data.indexOf(skr2Marker, searchOffset);
    if (skr2Offset === -1) break;
    
    // Read SKR2 header
    const width = data.readUInt32LE(skr2Offset + 16);
    const height = data.readUInt32LE(skr2Offset + 20);
    const spriteCount = data.readUInt32LE(skr2Offset + 24);
    
    // Validate dimensions
    if (width > 0 && width <= 256 && height > 0 && height <= 256) {
      // Find next marker (SKR2 or ARTX) to calculate data size
      let nextMarker = data.indexOf(skr2Marker, skr2Offset + 4);
      if (nextMarker === -1) {
        // Look for ARTX footer
        nextMarker = data.indexOf(Buffer.from("ARTX", "ascii"), skr2Offset + 4);
      }
      if (nextMarker === -1) {
        nextMarker = data.length;
      }
      
    const dataSize = nextMarker - skr2Offset - 32; // 32 bytes for SKR2 header

    frames.push({
      index: frames.length,
      offset: skr2Offset,
      width,
      height,
      spriteCount,
      dataSize,
      nextOffset: nextMarker,
    });
    }
    
    searchOffset = skr2Offset + 4;
  }
  
  return frames;
}

/**
 * 8-bit RLE decompressor for Road Rash sprite data
 * Format: Single byte [count] values
 * - High bit set (0x80): Repeat mode - repeat next byte (count & 0x7F) times
 * - High bit clear: Literal mode - copy next 'count' bytes
 * - count=0: Output single 0 byte
 */
function decompressRle8(data: Buffer, outputSize: number): Buffer | null {
  const output = Buffer.alloc(outputSize, 0);
  let inputPos = 0;
  let outputPos = 0;

  while (inputPos < data.length && outputPos < outputSize) {
    const count = data[inputPos++];
    if (count === undefined) break;

    if (count === 0) {
      output[outputPos++] = 0;
    } else if (count & 0x80) {
      const repeatCount = count & 0x7F;
      const value = data[inputPos++];
      if (value === undefined) break;
      for (let i = 0; i < repeatCount && outputPos < outputSize; i++) {
        output[outputPos++] = value;
      }
    } else {
      for (let i = 0; i < count && inputPos < data.length && outputPos < outputSize; i++) {
        output[outputPos++] = data[inputPos++];
      }
    }
  }

  return outputPos === outputSize ? output : null;
}

/**
 * 16-bit RLE decompressor for Road Rash sprite data
 * Format: 16-bit little-endian [count] values
 * - High bit set (0x8000): Repeat mode - repeat next byte (count & 0x7FFF) times
 * - High bit clear: Literal mode - copy next 'count' bytes
 * - count=0: Output single 0 byte
 */
function decompressRle16(data: Buffer, outputSize: number): Buffer | null {
  const output = Buffer.alloc(outputSize, 0);
  let inputPos = 0;
  let outputPos = 0;

  while (inputPos < data.length - 1 && outputPos < outputSize) {
    const count = data.readUInt16LE(inputPos);
    inputPos += 2;

    if (count === 0) {
      output[outputPos++] = 0;
    } else if (count & 0x8000) {
      const repeatCount = count & 0x7FFF;
      const value = data[inputPos++];
      if (value === undefined) break;
      for (let i = 0; i < repeatCount && outputPos < outputSize; i++) {
        output[outputPos++] = value;
      }
    } else {
      for (let i = 0; i < count && inputPos < data.length && outputPos < outputSize; i++) {
        output[outputPos++] = data[inputPos++];
      }
    }
  }

  return outputPos === outputSize ? output : null;
}

/**
 * Auto-detect and decompress using the appropriate RLE format
 * Tries multiple offsets (+64, +96, +128) and both 8-bit and 16-bit formats
 */
function decompressRleAuto(data: Buffer, frameEnd: number, expectedSize: number): { data: Buffer | null; offset: number; format: string } {
  const offsets = [64, 96, 128];
  const formats = [
    { name: '16-bit', fn: decompressRle16 },
    { name: '8-bit', fn: decompressRle8 }
  ];

  for (const offset of offsets) {
    const compressedData = data.slice(offset, frameEnd);
    for (const format of formats) {
      const result = format.fn(compressedData, expectedSize);
      if (result) {
        return { data: result, offset, format: format.name };
      }
    }
  }

  return { data: null, offset: -1, format: 'unknown' };
}

/**
 * Extract SKR2 frame with proper dimensions
 * 
 * Structure discovered from hex dump analysis:
 * - SKR2 header (32 bytes): width at +16, height at +20, spriteCount at +24
 * - Offset table (32 bytes): at +32
 * - Metadata/padding (variable): at +64, +96, or +128
 * - ALL sprites compressed together using RLE
 * - Decompress entire block, then split into individual sprites
 */
function extractSkr2Frame(
  data: Buffer,
  frame: Skr2Frame,
  nextFrameOffset: number,
  outputDir: string,
  entryName: string,
  palette: PaletteColor[] | null
): number {
  const totalExpectedSize = frame.width * frame.height * frame.spriteCount;

  console.log(`  Frame ${frame.index}: ${frame.width}x${frame.height} (sprites: ${frame.spriteCount}, total: ${totalExpectedSize} bytes)`);

  // Auto-detect compression format and offset
  const { data: decompressed, offset, format } = decompressRleAuto(
    data.slice(frame.offset),
    nextFrameOffset - frame.offset,
    totalExpectedSize
  );

  if (!decompressed) {
    console.log(`    Failed to decompress frame (tried all offsets and formats)`);
    return 0;
  }

  console.log(`    Decompressed using ${format} RLE at +${offset} (${nextFrameOffset - frame.offset - offset} compressed bytes -> ${decompressed.length} pixels)`);

  // Save the complete spritesheet (all sprites in one image)
  // Calculate total dimensions: sprites are arranged horizontally
  const sheetWidth = frame.width * frame.spriteCount;
  const sheetHeight = frame.height;
  
  const sheetPath = path.join(
    outputDir,
    `${entryName}_frame${frame.index}_spritesheet_${sheetWidth}x${sheetHeight}.png`
  );

  let savedCount = 0;
  if (saveSprite(decompressed, sheetWidth, sheetHeight, sheetPath, palette)) {
    savedCount = frame.spriteCount;
    console.log(`    ✓ Saved spritesheet ${sheetWidth}x${sheetHeight} with ${frame.spriteCount} sprites`);
  }

  return savedCount;
}

/**
 * Save individual sprite
 */
function saveSprite(
  pixelData: Buffer,
  width: number,
  height: number,
  outputPath: string,
  palette: PaletteColor[] | null
): boolean {
  const png = new PNG({ width, height, colorType: 6 });
  let hasVisibleContent = false;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (idx >= pixelData.length) continue;

      const pixelIndex = pixelData[idx];
      const poff = (y * width + x) * 4;

      if (pixelIndex === 0 || !palette) {
        png.data[poff] = 0;
        png.data[poff + 1] = 0;
        png.data[poff + 2] = 0;
        png.data[poff + 3] = pixelIndex === 0 ? 0 : 255;
      } else {
        const color = palette[pixelIndex] || { r: pixelIndex, g: pixelIndex, b: pixelIndex };
        png.data[poff] = color.r;
        png.data[poff + 1] = color.g;
        png.data[poff + 2] = color.b;
        png.data[poff + 3] = 255;
        if (pixelIndex !== 0) hasVisibleContent = true;
      }
    }
  }

  if (!hasVisibleContent) {
    return false;
  }

  fs.writeFileSync(outputPath, PNG.sync.write(png));
  return true;
}

async function main() {
  const inputPath = path.resolve(__dirname, "../../game/DATA/FAMILIES.RSC");
  const palettePath = path.resolve(__dirname, "../../game/DATA/PALETTE.RAW");
  const outputDir = path.resolve(__dirname, "../dump/DATA/FAMILIES");

  if (!fs.existsSync(inputPath)) {
    console.error(`File not found: ${inputPath}`);
    process.exit(1);
  }

  fs.mkdirSync(outputDir, { recursive: true });

  const palette = loadPalette(palettePath);
  if (palette) {
    console.log(`Loaded palette with ${palette.length} colors from ${palettePath}\n`);
  } else {
    console.log(`Warning: Could not load palette from ${palettePath}, extracting as grayscale\n`);
  }

  console.log("Parsing FAMILIES.RSC...");
  const entries = parseRscFile(inputPath);
  console.log(`Found ${entries.length} entries\n`);

  let processed = 0;
  let success = 0;
  let totalFrames = 0;
  let totalSprites = 0;

  for (const entry of entries) {
    if (entry.size < 100) continue;

    console.log(`\n[${processed + 1}] Processing ${entry.type}_${entry.index} (${entry.size} bytes)`);

    const decompressed = await decompressEntry(entry);

    if (decompressed && decompressed.length > 16) {
      console.log(` Decompressed: ${decompressed.length} bytes`);

      // Save raw decompressed data for debugging
      const rawPath = path.join(outputDir, `${entry.type}_${entry.index}.FAM`);
      fs.writeFileSync(rawPath, decompressed);

      // Parse SKR2 animation frames
      const frames = parseSkr2Frames(decompressed);
      console.log(` Found ${frames.length} animation frames`);

      let entrySavedCount = 0;
      for (let i = 0; i < frames.length; i++) {
        const frame = frames[i];
        // Calculate next frame offset (relative to frame offset in decompressed data)
        const nextFrameOffset = i < frames.length - 1 ? frames[i + 1].offset : decompressed.length;
        const count = extractSkr2Frame(decompressed, frame, nextFrameOffset, outputDir, `${entry.type}_${entry.index}`, palette);
        if (count > 0) {
          console.log(`   ✓ Frame ${frame.index}: ${count} sprites extracted`);
          entrySavedCount += count;
          totalSprites += count;
        }
      }

      if (entrySavedCount > 0) {
        console.log(` Total: ${entrySavedCount} sprites from ${frames.length} frames`);
        success++;
        totalFrames += frames.length;
      }
    } else {
      console.log(` Failed to decompress or too small`);
    }

    processed++;
  }

  console.log(`\n✅ Done! Processed ${processed} entries, successfully extracted from ${success} entries.`);
  console.log(`Total: ${totalFrames} frames, ${totalSprites} sprites.`);
  console.log(`Output directory: ${outputDir}`);
}

main().catch(console.error);
