#!/usr/bin/env ts-node
/**
 * BIKESPEC.RSC Decoder
 * 
 * Decodes bike specifications from Road Rash PC (1996) BIKESPEC.RSC file.
 * Generates two output files:
 * - output/bikespec.json: Simple, clean format with descriptive field names
 * - dump/DATA/bikespec_decoded.json: Detailed format with all raw field data
 * 
 * Usage: npx ts-node generate-bikespec.ts
 */
import * as fs from "fs";
import * as path from "path";
const bikespecPath = path.join(__dirname, "dump/DATA/BIKESPEC.RSC");
const outputDir = path.join(__dirname, "output");
const dumpDir = path.join(__dirname, "dump/DATA");
if (!fs.existsSync(bikespecPath)) {
  console.error("BIKESPEC.RSC not found");
  process.exit(1);
}
// Ensure directories exist
fs.mkdirSync(outputDir, { recursive: true });
fs.mkdirSync(dumpDir, { recursive: true });
const data = fs.readFileSync(bikespecPath);
console.log("=== Generating Bike Specifications ===\n");
// Parse RSC
const fileListOffset = data.readUInt32LE(16);
const dataOffset = data.readUInt32LE(20);
const entryCount = Math.floor(dataOffset / 32);
// Field mapping for output version (offset -> descriptive name)
const fieldMap: { [key: number]: string } = {
  24: "engineSize",
  36: "price",
  40: "topSpeed",
  52: "acceleration",
  60: "handling",
  68: "durability",
  76: "bounty",
  84: "nitro",
  92: "totalScore",
};
// Simple bikes array for output
const simpleBikes: any[] = [];
// Detailed bikes array for dump
const detailedBikes: any[] = [];
let offset = fileListOffset + 16;
for (let i = 0; i < entryCount && offset + 32 <= data.length; i++) {
  const typeRaw = data.slice(offset, offset + 4);
  const type = Array.from(typeRaw)
    .reverse()
    .map((b) => String.fromCharCode(b))
    .join("")
    .replace(/[^\x20-\x7E]/g, ".")
    .trim() || "UNKN";
  
  const index = data.readUInt32LE(offset + 4);
  const entryDataOffset = data.readUInt32LE(offset + 8);
  const size = data.readUInt32LE(offset + 12);
  
  offset += 32;
  
  if (size > 0 && entryDataOffset > 0 && entryDataOffset + size <= data.length) {
    const bikeData = data.slice(entryDataOffset, entryDataOffset + size);
    
    // Extract simple stats
    const simpleStats = {
      engineSize: bikeData.readUInt32LE(24),
      price: bikeData.readUInt32LE(36),
      topSpeed: bikeData.readUInt32LE(40),
      acceleration: bikeData.readUInt32LE(52),
      handling: bikeData.readUInt32LE(60),
      durability: bikeData.readUInt32LE(68),
      bounty: bikeData.readUInt32LE(76),
      nitro: bikeData.readUInt32LE(84),
      totalScore: bikeData.readUInt32LE(92),
    };
    
    // Add to simple array
    simpleBikes.push({
      id: index,
      name: `Bike ${index}`,
      tier: getTier(simpleStats.totalScore),
      isBoss: index === 8,
      stats: simpleStats
    });
    
    // Build detailed version with all fields
    const detailedParsed: any = {};
    for (let j = 0; j < Math.min(size, 128); j += 4) {
      if (j + 4 <= bikeData.length) {
        const uint32 = bikeData.readUInt32LE(j);
        const int32 = bikeData.readInt32LE(j);
        const float = bikeData.readFloatLE(j);
        
        if (uint32 !== 0 || int32 !== 0) {
          const fieldName = fieldMap[j] || `field_${j}`;
          detailedParsed[fieldName] = {
            offset: j,
            uint32: uint32,
            int32: int32,
            float: float
          };
        }
      }
    }
    
    detailedBikes.push({
      id: index,
      type: type,
      raw: {
        header: bikeData.slice(0, 64).toString("hex")
      },
      parsed: detailedParsed
    });
  }
}
function getTier(score: number): string {
  if (score >= 14000) return "BOSS";
  if (score >= 10000) return "TIER_2";
  if (score >= 9000) return "TIER_3";
  return "TIER_4";
}
// Save simple version to output
const outputPath = path.join(outputDir, "bikespec.json");
fs.writeFileSync(outputPath, JSON.stringify(simpleBikes, null, 2));
// Save detailed version to dump
const dumpPath = path.join(dumpDir, "bikespec_decoded.json");
fs.writeFileSync(dumpPath, JSON.stringify(detailedBikes, null, 2));
console.log(`Generated ${simpleBikes.length} bike specifications`);
console.log(`\nSimple version: ${outputPath}`);
console.log(`Detailed version: ${dumpPath}`);
// Display summary
console.log("\n=== Bike Statistics ===\n");
for (const bike of simpleBikes) {
  const s = bike.stats;
  console.log(
    `Bike ${bike.id.toString().padStart(2)}: ` +
    `${s.engineSize}cc, $${s.price}, ${s.topSpeed}km/h, ` +
    `Score: ${s.totalScore}, Tier: ${bike.tier}${bike.isBoss ? ' (BOSS)' : ''}`
  );
}
console.log("\n=== Done ===");