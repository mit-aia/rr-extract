#!/usr/bin/env ts-node
/**
 * RSC File Parser for Road Rash (1996 PC)
 * 
 * Parses resource containers (RSC files) and extracts structured data.
 * RSC files contain hierarchical chunks of game data.
 */

import * as fs from "fs";
import * as path from "path";

// Known container signatures from rsrc_extractor.js
const CONTAINER_SIGS = [
  "CSRE", // Course resources
  "CRSR", // Container resources  
  "CMAF", // Materials/Textures
  "PSRC", // Physics resources
  "SGSR", // Graphics resources
  "DONR", // Unknown
  "TSFO", // Unknown
  "OFST", // Offset data
  "MAF ", // Material families (with space)
];

interface RscEntry {
  type: string;
  index: number;
  offset: number;
  size: number;
  data: Buffer;
  isContainer: boolean;
  children?: RscEntry[];
}

interface RscFile {
  filename: string;
  header: {
    signature: string;
    version: number;
    unknown: number;
    fileListOffset: number;
    dataOffset: number;
    entryCount: number;
  };
  entries: RscEntry[];
}

class RscParser {
  private data: Buffer;
  private filename: string;

  constructor(filepath: string) {
    this.data = fs.readFileSync(filepath);
    this.filename = path.basename(filepath);
  }

  parse(): RscFile {
    // Parse header
    const signature = this.readString(0, 4).trim();
    const version = this.readUInt32(4);
    const unknown = this.readUInt32(8);
    const fileListOffset = this.readUInt32(16);
    const dataOffset = this.readUInt32(20);
    const entryCount = Math.floor(dataOffset / 32);

    const rscFile: RscFile = {
      filename: this.filename,
      header: {
        signature,
        version,
        unknown,
        fileListOffset,
        dataOffset,
        entryCount,
      },
      entries: [],
    };

    // Parse entries
    if (CONTAINER_SIGS.includes(signature)) {
      this.parseEntries(rscFile, fileListOffset + 16, entryCount);
    }

    return rscFile;
  }

  private parseEntries(rscFile: RscFile, startOffset: number, count: number): void {
    let currentOffset = startOffset;

    for (let i = 0; i < count && currentOffset + 32 <= this.data.length; i++) {
      // Read entry header (32 bytes)
      const typeRaw = this.data.slice(currentOffset, currentOffset + 4);
      const type = Array.from(typeRaw)
        .reverse()
        .map((b: number) => String.fromCharCode(b))
        .join("")
        .replace(/[^a-zA-Z0-9]/g, "")
        .trim() || "UNKN";

      const index = this.readUInt32(currentOffset + 4);
      const dataOffset = this.readUInt32(currentOffset + 8);
      const size = this.readUInt32(currentOffset + 12);

      currentOffset += 32;

      if (size === 0 || dataOffset === 0 || dataOffset + size > this.data.length) {
        continue;
      }

      const entryData = this.data.slice(dataOffset, dataOffset + size);
      const isContainer = this.isContainer(entryData);

      const entry: RscEntry = {
        type,
        index,
        offset: dataOffset,
        size,
        data: entryData,
        isContainer,
      };

      // Recursively parse containers
      if (isContainer && size > 24) {
        entry.children = this.parseContainer(entryData);
      }

      rscFile.entries.push(entry);
    }
  }

  private isContainer(buffer: Buffer): boolean {
    if (buffer.length < 4) return false;
    const sig = buffer.slice(0, 4).toString("ascii").trim();
    return CONTAINER_SIGS.includes(sig);
  }

  private parseContainer(buffer: Buffer): RscEntry[] {
    const children: RscEntry[] = [];
    
    if (buffer.length < 24) return children;

    const signature = buffer.slice(0, 4).toString("ascii").trim();
    const fileListOffset = buffer.readUInt32LE(16);
    const dataOffset = buffer.readUInt32LE(20);
    const entryCount = Math.floor(dataOffset / 32);

    if (!CONTAINER_SIGS.includes(signature) || entryCount === 0 || entryCount > 1000) {
      return children;
    }

    let currentOffset = fileListOffset + 16;

    for (let i = 0; i < entryCount && currentOffset + 32 <= buffer.length; i++) {
      const typeRaw = buffer.slice(currentOffset, currentOffset + 4);
      const type = Array.from(typeRaw)
        .reverse()
        .map((b: number) => String.fromCharCode(b))
        .join("")
        .replace(/[^a-zA-Z0-9]/g, "")
        .trim() || "UNKN";

      const index = buffer.readUInt32LE(currentOffset + 4);
      const childDataOffset = buffer.readUInt32LE(currentOffset + 8);
      const size = buffer.readUInt32LE(currentOffset + 12);

      currentOffset += 32;

      if (size === 0 || childDataOffset === 0 || childDataOffset + size > buffer.length) {
        continue;
      }

      const childData = buffer.slice(childDataOffset, childDataOffset + size);
      const isContainer = this.isContainer(childData);

      const entry: RscEntry = {
        type,
        index,
        offset: childDataOffset,
        size,
        data: childData,
        isContainer,
      };

      if (isContainer && size > 24) {
        entry.children = this.parseContainer(childData);
      }

      children.push(entry);
    }

    return children;
  }

  private readString(offset: number, length: number): string {
    return this.data.slice(offset, offset + length).toString("ascii");
  }

  private readUInt32(offset: number): number {
    return this.data.readUInt32LE(offset);
  }

  /**
   * Convert parsed data to JSON-serializable format
   */
  toJSON(): any {
    const result = this.parse();
    
    // Convert to plain objects
    const convertEntry = (entry: RscEntry): any => ({
      type: entry.type,
      index: entry.index,
      offset: entry.offset,
      size: entry.size,
      isContainer: entry.isContainer,
      dataHex: entry.data.slice(0, 64).toString("hex") + (entry.data.length > 64 ? "..." : ""),
      dataLength: entry.data.length,
      children: entry.children ? entry.children.map(convertEntry) : undefined,
    });

    return {
      filename: result.filename,
      header: result.header,
      entries: result.entries.map(convertEntry),
    };
  }
}

export { RscParser, CONTAINER_SIGS };
export type { RscFile, RscEntry };

// Standalone execution
if (require.main === module) {
  const args = process.argv.slice(2);
  
  if (args.length < 1) {
    console.log("Usage: npx ts-node src/parser/rsc-parser.ts <rsc_file> [output.json]");
    console.log("       npx ts-node src/parser/rsc-parser.ts --all [output_dir]");
    process.exit(1);
  }
  
  if (args[0] === "--all") {
    // Parse all RSC files
    const rscDir = path.join(__dirname, "../../../game/DATA");
    const outputDir = args[1] || path.join(__dirname, "../../output/RSC");
    
    if (!fs.existsSync(rscDir)) {
      console.error(`Directory not found: ${rscDir}`);
      process.exit(1);
    }
    
    fs.mkdirSync(outputDir, { recursive: true });
    
    const rscFiles = fs.readdirSync(rscDir).filter(f => f.toUpperCase().endsWith(".RSC"));
    
    console.log(`Found ${rscFiles.length} RSC files\n`);
    
    for (const rscFile of rscFiles) {
      const inputPath = path.join(rscDir, rscFile);
      const outputPath = path.join(outputDir, `${rscFile}.json`);
      
      try {
        const parser = new RscParser(inputPath);
        const result = parser.toJSON();
        
        fs.writeFileSync(outputPath, JSON.stringify(result, null, 2));
        
        console.log(`✓ ${rscFile}`);
        console.log(`  Signature: ${result.header.signature}`);
        console.log(`  Entries: ${result.entries.length}`);
        console.log(`  → ${outputPath}`);
      } catch (err: any) {
        console.error(`✗ ${rscFile}: ${err.message}`);
      }
    }
    
    console.log(`\n✅ All RSC files parsed to: ${outputDir}`);
  } else {
    // Parse single file
    const inputFile = args[0];
    const outputFile = args[1] || inputFile.replace(/\.RSC$/i, "_parsed.json");
    
    if (!fs.existsSync(inputFile)) {
      console.error(`File not found: ${inputFile}`);
      process.exit(1);
    }
    
    try {
      const parser = new RscParser(inputFile);
      const result = parser.toJSON();
      
      fs.writeFileSync(outputFile, JSON.stringify(result, null, 2));
      
      console.log(`\n✅ Parsed: ${inputFile}`);
      console.log(`  Signature: ${result.header.signature}`);
      console.log(`  Version: ${result.header.version}`);
      console.log(`  Entries: ${result.entries.length}`);
      console.log(`  → ${outputFile}`);
      
      // Show first few entries
      if (result.entries.length > 0) {
        console.log(`\n  First ${Math.min(5, result.entries.length)} entries:`);
        result.entries.slice(0, 5).forEach((entry: any, i: number) => {
          console.log(`    ${i + 1}. ${entry.type}_${entry.index} (${entry.size} bytes)`);
        });
      }
    } catch (err: any) {
      console.error(`\n❌ Error:`, err.message);
      process.exit(1);
    }
  }
}
