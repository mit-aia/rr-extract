#!/usr/bin/env ts-node
/**
 * Simple FAMILIES.RSC Extractor
 * Extracts raw FAM entries as binary files
 */

import * as fs from "fs";
import * as path from "path";

const decodeImplode = require("implode-decoder");

interface FamEntry {
  type: string;
  index: number;
  offset: number;
  size: number;
  data: Buffer;
}

function parseRscFile(rscPath: string): FamEntry[] {
  const data = fs.readFileSync(rscPath);
  const entries: FamEntry[] = [];

  const fileListOffset = data.readUInt32LE(16);
  const dataOffset = data.readUInt32LE(20);
  const entryCount = Math.floor(dataOffset / 32);

  console.log(`RSC Header: ${entryCount} entries`);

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

    decoder.on("data", (chunk: Buffer) => chunks.push(chunk));
    decoder.on("end", () => resolve(Buffer.concat(chunks)));
    decoder.on("error", () => resolve(null));

    decoder.write(compressedData);
    decoder.end();
  });
}

async function main() {
  const inputPath = path.resolve(__dirname, "../../game/DATA/FAMILIES.RSC");
  const outputDir = path.resolve(__dirname, "../dump/DATA/FAMILIES");

  if (!fs.existsSync(inputPath)) {
    console.error(`File not found: ${inputPath}`);
    process.exit(1);
  }

  fs.mkdirSync(outputDir, { recursive: true });

  console.log("Parsing FAMILIES.RSC...");
  const entries = parseRscFile(inputPath);
  console.log(`Found ${entries.length} entries\n`);

  let processed = 0;
  let success = 0;

  for (const entry of entries) {
    if (entry.size < 100) continue;

    const decompressed = await decompressEntry(entry);

    if (decompressed && decompressed.length > 16) {
      const outputPath = path.join(outputDir, `FAM_${entry.index}.FAM`);
      fs.writeFileSync(outputPath, decompressed);
      console.log(`✓ FAM_${entry.index}.FAM (${decompressed.length} bytes)`);
      success++;
    } else {
      console.log(`✗ FAM_${entry.index} - Failed to decompress`);
    }

    processed++;
  }

  console.log(`\n✅ Done! Processed ${processed} entries, extracted ${success} files.`);
  console.log(`Output: ${outputDir}`);
}

main().catch(console.error);
