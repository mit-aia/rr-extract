#!/usr/bin/env ts-node
import * as fs from "fs";
import * as path from "path";
import { PNG } from "pngjs";

const cel17Path = path.join(__dirname, "dump/DATA/GLOBAL/CEL_17.raw");
const outputDir = path.join(__dirname, "output/experimental/cel17_aspects");
const palettePath = path.join(__dirname, "output/palette/palette.json");

if (!fs.existsSync(cel17Path)) {
  console.error("CEL_17.raw not found");
  process.exit(1);
}

if (!fs.existsSync(palettePath)) {
  console.error("Palette not found");
  process.exit(1);
}

const data = fs.readFileSync(cel17Path);
const palette = JSON.parse(fs.readFileSync(palettePath, "utf-8"));

fs.mkdirSync(outputDir, { recursive: true });

console.log("=== CEL_17 thinnest width (halved again) ===\n");
console.log(`Total size: ${data.length} bytes`);

// Skip BCC header
const imageData = data.slice(4);
console.log(`Image data: ${imageData.length} bytes\n`);

const targetSize = imageData.length; // 12256

// Halve width again: 38 -> 19
const thinnestWidth = 19;
const calculatedHeight = Math.floor(targetSize / thinnestWidth);

console.log(`Original: 76x160`);
console.log(`First halving: 38x320`);
console.log(`Second halving: ${thinnestWidth}x${calculatedHeight}\n`);

// Try around this height
const testConfigs = [
  { w: 19, h: 640 },
  { w: 19, h: 645 }, // Try slightly taller
  { w: 19, h: 638 }, // Try slightly shorter
  { w: 18, h: 680 }, // Close to 19
  { w: 20, h: 612 }, // Close to 19
  { w: 16, h: 765 }, // Very thin
  { w: 24, h: 510 }, // Medium thin
];

for (const config of testConfigs) {
  const needed = config.w * config.h;
  const remainder = targetSize - needed;
  
  console.log(`${config.w}x${config.h}:`);
  console.log(`  Needs: ${needed} bytes`);
  console.log(`  Have: ${targetSize} bytes`);
  console.log(`  Remainder: ${remainder}`);
  
  if (targetSize >= needed) {
    const png = new PNG({ width: config.w, height: config.h });
    
    for (let y = 0; y < config.h; y++) {
      for (let x = 0; x < config.w; x++) {
        const idx = y * config.w + x;
        const pixelIndex = imageData[idx] || 0;
        const offset = (y * config.w + x) * 4;
        
        if (pixelIndex === 0) {
          png.data[offset] = 0;
          png.data[offset + 1] = 0;
          png.data[offset + 2] = 0;
          png.data[offset + 3] = 0;
        } else if (palette[pixelIndex]) {
          const color = palette[pixelIndex];
          png.data[offset] = color.r;
          png.data[offset + 1] = color.g;
          png.data[offset + 2] = color.b;
          png.data[offset + 3] = 255;
        } else {
          png.data[offset] = pixelIndex;
          png.data[offset + 1] = pixelIndex;
          png.data[offset + 2] = pixelIndex;
          png.data[offset + 3] = 255;
        }
      }
    }
    
    const outPath = path.join(outputDir, `CEL_17_${config.w}x${config.h}_thinnest.png`);
    fs.writeFileSync(outPath, PNG.sync.write(png));
    console.log(`  -> Exported: ${outPath}`);
  } else {
    console.log(`  -> Not enough data`);
  }
}

// Also try header skipping for the very thin ones
console.log("\n=== Very thin with header skipping ===\n");

const thinConfigs = [
  { w: 19, h: 640 },
  { w: 18, h: 680 },
  { w: 16, h: 765 },
];

const headerSizes = [19, 38, 76];

for (const config of thinConfigs) {
  for (const headerSize of headerSizes) {
    const actualData = imageData.slice(headerSize);
    const needed = config.w * config.h;
    const remainder = actualData.length - needed;
    
    if (actualData.length >= needed) {
      console.log(`${config.w}x${config.h} (skip ${headerSize}):`);
      console.log(`  Remainder: ${remainder}`);
      
      const png = new PNG({ width: config.w, height: config.h });
      
      for (let y = 0; y < config.h; y++) {
        for (let x = 0; x < config.w; x++) {
          const idx = y * config.w + x;
          const pixelIndex = actualData[idx] || 0;
          const offset = (y * config.w + x) * 4;
          
          if (pixelIndex === 0) {
            png.data[offset] = 0;
            png.data[offset + 1] = 0;
            png.data[offset + 2] = 0;
            png.data[offset + 3] = 0;
          } else if (palette[pixelIndex]) {
            const color = palette[pixelIndex];
            png.data[offset] = color.r;
            png.data[offset + 1] = color.g;
            png.data[offset + 2] = color.b;
            png.data[offset + 3] = 255;
          } else {
            png.data[offset] = pixelIndex;
            png.data[offset + 1] = pixelIndex;
            png.data[offset + 2] = pixelIndex;
            png.data[offset + 3] = 255;
          }
        }
      }
      
      const outPath = path.join(outputDir, `CEL_17_${config.w}x${config.h}_skip${headerSize}_thinnest.png`);
      fs.writeFileSync(outPath, PNG.sync.write(png));
      console.log(`    -> Exported`);
    }
  }
}

console.log(`\n=== Done ===`);
console.log(`Output: ${outputDir}`);
