#!/usr/bin/env ts-node
/**
 * CAR File Parser for Road Rash (1996 PC)
 * 
 * Parses traffic/vehicle spawn data from CAR files.
 * CAR files use a chunk-based format similar to RSC files.
 */

import * as fs from "fs";
import * as path from "path";

// Chunk types found in CAR files
interface ChunkHeader {
  tag: string;
  entryCount: number;
  dataOffset: number;
  size: number;
  fileOffset: number; // Where this chunk header is in the file
}

interface CarFile {
  filename: string;
  trackName: string;
  header: {
    magic: string;
    version: number;
    unknown: number;
  };
  chunks: ChunkHeader[];
  vehicles: VehicleEntry[];
  spawnData: SpawnEntry[];
  rawData: { [key: string]: string }; // Raw hex data for unknown chunks
}

interface VehicleEntry {
  type: string;
  model: string;
  index: number;
  chunkIndex: number;
  dataHex: string;
}

interface SpawnEntry {
  type: string;
  index: number;
  dataHex: string;
}

class CarParser {
  private data: Buffer;
  private filename: string;

  constructor(filepath: string) {
    this.data = fs.readFileSync(filepath);
    this.filename = path.basename(filepath);
  }

  parse(): CarFile {
    const trackName = path.basename(this.filename, ".CAR");
    
    // Parse header (12 bytes)
    const magic = this.readString(0, 4);
    const version = this.readUInt32(4);
    const unknown = this.readUInt32(8);

    console.log(`  Header: ${magic} v${version}, unknown=${unknown}`);

    const carFile: CarFile = {
      filename: this.filename,
      trackName,
      header: {
        magic,
        version,
        unknown,
      },
      chunks: [],
      vehicles: [],
      spawnData: [],
      rawData: {},
    };

    // Chunks start at offset 0x48 (72 bytes) based on file analysis
    // This appears to be a fixed header size
    let offset = 0x48;
    
    // Parse all chunks
    while (offset < this.data.length - 16) {
      const chunk = this.parseChunkHeader(offset);
      if (chunk) {
        carFile.chunks.push(chunk);
        
        // Parse specific chunk types
        if (chunk.tag === "MINA" || chunk.tag === "SNAC") {
          this.parseVehicleChunk(chunk, carFile);
        } else if (chunk.tag === "NARR") {
          this.parseSpawnChunk(chunk, carFile);
        } else {
          // Save raw data for other chunks
          const rawData = this.data.slice(chunk.dataOffset, chunk.dataOffset + Math.min(chunk.size, 256));
          carFile.rawData[chunk.tag] = rawData.toString("hex");
        }
        
        // Move to next chunk header
        offset += 16;
      } else {
        offset += 4; // Skip ahead and keep looking
      }
      
      // Safety check
      if (offset > this.data.length) break;
    }

    return carFile;
  }

  private parseChunkHeader(offset: number): ChunkHeader | null {
    if (offset + 16 > this.data.length) {
      return null;
    }

    const tag = this.data.slice(offset, offset + 4).toString("ascii");
    
    // Validate tag (must be 4 uppercase letters)
    if (!/^[A-Z]{4}$/.test(tag)) {
      return null;
    }

    const entryCount = this.readUInt32(offset + 4);
    const dataOffset = this.readUInt32(offset + 8);
    const size = this.readUInt32(offset + 12);

    // Validate data offset and size
    if (dataOffset >= this.data.length || size > this.data.length || size < 0) {
      return null;
    }

    return {
      tag,
      entryCount,
      dataOffset,
      size,
      fileOffset: offset,
    };
  }

  private parseVehicleChunk(chunk: ChunkHeader, carFile: CarFile): void {
    const vehicleType = chunk.tag === "MINA" ? "minivan" : "car";
    
    for (let i = 0; i < chunk.entryCount; i++) {
      const entryOffset = chunk.dataOffset + (i * 32); // Assume 32-byte entries
      
      if (entryOffset + 32 > this.data.length) break;
      
      const entryData = this.data.slice(entryOffset, entryOffset + 32);
      
      carFile.vehicles.push({
        type: vehicleType,
        model: `${vehicleType}_${i}`,
        index: i,
        chunkIndex: carFile.chunks.length - 1,
        dataHex: entryData.toString("hex"),
      });
    }
  }

  private parseSpawnChunk(chunk: ChunkHeader, carFile: CarFile): void {
    for (let i = 0; i < chunk.entryCount; i++) {
      const entryOffset = chunk.dataOffset + (i * 16); // Assume 16-byte entries
      
      if (entryOffset + 16 > this.data.length) break;
      
      const entryData = this.data.slice(entryOffset, entryOffset + 16);
      
      carFile.spawnData.push({
        type: "spawn",
        index: i,
        dataHex: entryData.toString("hex"),
      });
    }
  }

  private readString(offset: number, length: number): string {
    return this.data.slice(offset, offset + length).toString("ascii");
  }

  private readUInt32(offset: number): number {
    return this.data.readUInt32LE(offset);
  }
}

// Export functions
export { CarParser };
export type { CarFile, VehicleEntry, SpawnEntry, ChunkHeader };

// Standalone execution
if (require.main === module) {
  const args = process.argv.slice(2);
  
  if (args.length < 1) {
    console.log("Usage: npx ts-node src/parser/car-parser.ts <car_file> [output.json]");
    console.log("       npx ts-node src/parser/car-parser.ts --all [output_dir]");
    process.exit(1);
  }
  
  if (args[0] === "--all") {
    // Parse all CAR files
    const carsDir = path.join(__dirname, "../../../game/DATA/CARS");
    const outputDir = args[1] || path.join(__dirname, "../../output/CARS");
    
    if (!fs.existsSync(carsDir)) {
      console.error(`Directory not found: ${carsDir}`);
      process.exit(1);
    }
    
    fs.mkdirSync(outputDir, { recursive: true });
    
    const carFiles = fs.readdirSync(carsDir).filter(f => f.toUpperCase().endsWith(".CAR"));
    
    console.log(`Found ${carFiles.length} CAR files\n`);
    
    for (const carFile of carFiles) {
      const inputPath = path.join(carsDir, carFile);
      const trackName = path.basename(carFile, ".CAR");
      const outputPath = path.join(outputDir, `${trackName}.json`);
      
      try {
        const parser = new CarParser(inputPath);
        const result = parser.parse();
        
        fs.writeFileSync(outputPath, JSON.stringify(result, null, 2));
        
        console.log(`✓ ${carFile}`);
        console.log(`  Chunks: ${result.chunks.length}`);
        console.log(`  Vehicles: ${result.vehicles.length}`);
        console.log(`  → ${outputPath}`);
      } catch (err: any) {
        console.error(`✗ ${carFile}: ${err.message}`);
      }
    }
    
    console.log(`\n✅ All CAR files parsed to: ${outputDir}`);
  } else {
    // Parse single file
    const inputFile = args[0];
    const outputFile = args[1] || inputFile.replace(/\.CAR$/i, "_parsed.json");
    
    if (!fs.existsSync(inputFile)) {
      console.error(`File not found: ${inputFile}`);
      process.exit(1);
    }
    
    try {
      const parser = new CarParser(inputFile);
      const result = parser.parse();
      
      fs.writeFileSync(outputFile, JSON.stringify(result, null, 2));
      
      console.log(`\n✅ Parsed: ${inputFile}`);
      console.log(`  Track: ${result.trackName}`);
      console.log(`  Magic: ${result.header.magic}`);
      console.log(`  Version: ${result.header.version}`);
      console.log(`  Chunks: ${result.chunks.length}`);
      console.log(`    ${result.chunks.map(c => c.tag).join(", ")}`);
      console.log(`  Vehicles: ${result.vehicles.length}`);
      console.log(`  Spawn Data: ${result.spawnData.length}`);
      console.log(`  → ${outputFile}`);
    } catch (err: any) {
      console.error(`\n❌ Error:`, err.message);
      console.error(err.stack);
      process.exit(1);
    }
  }
}
