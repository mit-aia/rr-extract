#!/usr/bin/env ts-node
/**
 * FAM to BMP Converter
 * Converts raw FAM files to 128px-wide bitmaps
 */

import * as fs from "fs";
import * as path from "path";

interface PaletteColor {
  r: number;
  g: number;
  b: number;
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
 * Create BMP file from indexed pixel data
 */
function createBMP(
  pixelData: Buffer,
  width: number,
  height: number,
  palette: PaletteColor[] | null,
  outputPath: string
): void {
  // BMP uses bottom-up rows with padding to 4-byte boundary
  const rowSize = Math.ceil((width * 3) / 4) * 4;
  const pixelArraySize = rowSize * height;
  const paletteSize = palette ? 256 * 4 : 0; // 256 colors * 4 bytes (BGRA)
  const headerSize = 14 + 40 + paletteSize; // File header + DIB header + palette
  const fileSize = headerSize + pixelArraySize;

  const bmp = Buffer.alloc(fileSize);
  let pos = 0;

  // BMP File Header (14 bytes)
  bmp.write("BM", pos); // Signature
  pos += 2;
  bmp.writeUInt32LE(fileSize, pos); // File size
  pos += 4;
  bmp.writeUInt32LE(0, pos); // Reserved
  pos += 4;
  bmp.writeUInt32LE(headerSize, pos); // Pixel data offset
  pos += 4;

  // DIB Header (BITMAPINFOHEADER - 40 bytes)
  bmp.writeUInt32LE(40, pos); // Header size
  pos += 4;
  bmp.writeInt32LE(width, pos); // Width
  pos += 4;
  bmp.writeInt32LE(height, pos); // Height (positive = bottom-up)
  pos += 4;
  bmp.writeUInt16LE(1, pos); // Planes
  pos += 2;
  bmp.writeUInt16LE(24, pos); // Bits per pixel (24 = RGB)
  pos += 2;
  bmp.writeUInt32LE(0, pos); // Compression (0 = none)
  pos += 4;
  bmp.writeUInt32LE(pixelArraySize, pos); // Image size
  pos += 4;
  bmp.writeInt32LE(2835, pos); // X pixels per meter
  pos += 4;
  bmp.writeInt32LE(2835, pos); // Y pixels per meter
  pos += 4;
  bmp.writeUInt32LE(0, pos); // Colors in palette
  pos += 4;
  bmp.writeUInt32LE(0, pos); // Important colors
  pos += 4;

  // Color Palette (if using 8-bit indexed, but we're outputting 24-bit RGB)
  // For 24-bit BMP, no palette is needed

  // Pixel Data (bottom-up, BGR format)
  const pixelDataOffset = pos;

  for (let y = height - 1; y >= 0; y--) {
    for (let x = 0; x < width; x++) {
      const pixelIndex = pixelData[y * width + x];
      const pixelOffset = pixelDataOffset + (height - 1 - y) * rowSize + x * 3;

      if (palette && pixelIndex < palette.length) {
        const color = palette[pixelIndex];
        bmp[pixelOffset] = color.b; // B
        bmp[pixelOffset + 1] = color.g; // G
        bmp[pixelOffset + 2] = color.r; // R
      } else {
        // Grayscale fallback
        bmp[pixelOffset] = pixelIndex; // B
        bmp[pixelOffset + 1] = pixelIndex; // G
        bmp[pixelOffset + 2] = pixelIndex; // R
      }
    }
  }

  fs.writeFileSync(outputPath, bmp);
}

/**
 * Convert FAM file to BMP
 * Uses 128px width with height calculated from file size
 */
function convertFamToBmp(
  famPath: string,
  outputPath: string,
  palette: PaletteColor[] | null,
  usePalette: boolean
): boolean {
  const data = fs.readFileSync(famPath);

  // Calculate height: fileSize / 128 (with rounding up)
  const width = 128;
  const height = Math.ceil(data.length / width);

  // Pad data to fill complete rows
  const expectedSize = width * height;
  let pixelData: Buffer;

  if (data.length < expectedSize) {
    // Pad with zeros (transparent)
    pixelData = Buffer.alloc(expectedSize, 0);
    data.copy(pixelData, 0, 0, data.length);
  } else {
    pixelData = data.slice(0, expectedSize);
  }

  const actualPalette = usePalette ? palette : null;
  createBMP(pixelData, width, height, actualPalette, outputPath);

  return true;
}

async function main() {
  const inputDir = path.resolve(__dirname, "../dump/DATA/FAMILIES");
  const outputDir = path.resolve(__dirname, "../output/DATA/FAMILIES");
  const palettePath = path.resolve(__dirname, "../../game/DATA/PALETTE.RAW");

  // Parse command line arguments
  const args = process.argv.slice(2);
  const usePalette = !args.includes("--no-palette");

  if (!fs.existsSync(inputDir)) {
    console.error(`Input directory not found: ${inputDir}`);
    console.error("Run extract-families-fix.ts first!");
    process.exit(1);
  }

  fs.mkdirSync(outputDir, { recursive: true });

  const palette = usePalette ? loadPalette(palettePath) : null;
  if (usePalette) {
    if (palette) {
      console.log(`Loaded palette with ${palette.length} colors\n`);
    } else {
      console.log(`Warning: Could not load palette, using grayscale\n`);
    }
  } else {
    console.log(`Palette disabled, using grayscale\n`);
  }

  // Find all .FAM files
  const files = fs.readdirSync(inputDir).filter(f => f.endsWith(".FAM"));

  console.log(`Found ${files.length} FAM files\n`);

  let converted = 0;

  for (const file of files.sort()) {
    const inputPath = path.join(inputDir, file);
    const outputFile = file.replace(".FAM", ".bmp");
    const outputPath = path.join(outputDir, outputFile);

    const data = fs.readFileSync(inputPath);
    const height = Math.ceil(data.length / 128);

    if (convertFamToBmp(inputPath, outputPath, palette, usePalette)) {
      console.log(`✓ ${file} -> ${outputFile} (128x${height})`);
      converted++;
    } else {
      console.log(`✗ ${file} - Conversion failed`);
    }
  }

  console.log(`\n✅ Done! Converted ${converted}/${files.length} files.`);
  console.log(`Output: ${outputDir}`);
  console.log(`\nUsage: ${usePalette ? "With palette (default)" : "Grayscale mode (--no-palette)"}`);
}

main().catch(console.error);
