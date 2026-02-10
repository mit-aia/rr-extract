#!/usr/bin/env ts-node
/**
 * RSC Texture/Sprite Explorer
 * 
 * Experimental script to extract potential textures and sprites from RSC files.
 * Attempts various interpretations of the binary data to find valid images.
 * 
 * Usage: npx ts-node tools/rsc-texture-explorer.ts [rsc_file] [options]
 * Options:
 *   --width=N      Try specific width
 *   --height=N     Try specific height
 *   --format=TYPE  Try format: rgba, rgb, indexed, gray
 *   --entry=NAME   Process specific entry (e.g., FAM_1)
 *   --output=DIR   Output directory (default: extract/output/experimental)
 */

import * as fs from "fs";
import * as path from "path";
import { PNG } from "pngjs";

interface ParsedEntry {
  type: string;
  index: number;
  data: Buffer;
  size: number;
  dataOffset?: number;
}

// Minimal RSC parser to extract full data
function parseRscFile(rscPath: string): { entries: ParsedEntry[] } {
  const data = fs.readFileSync(rscPath);
  const entries: ParsedEntry[] = [];
  
  // Check header
  const signature = data.slice(0, 4).toString("ascii").trim();
  if (signature !== "CRSR") {
    throw new Error(`Invalid RSC signature: ${signature}`);
  }
  
  const fileListOffset = data.readUInt32LE(16);
  const dataOffset = data.readUInt32LE(20);
  const entryCount = Math.floor(dataOffset / 32);
  
  // Parse entries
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
      data: data.slice(entryDataOffset, entryDataOffset + size),
      size,
      dataOffset: entryDataOffset,
    });
  }
  
  return { entries };
}

class RscTextureExplorer {
  private rscPath: string;
  private outputDir: string;
  private options: any;
  private parsedEntries: ParsedEntry[] = [];

  constructor(rscPath: string, outputDir: string, options: any = {}) {
    this.rscPath = rscPath;
    this.outputDir = outputDir;
    this.options = options;
  }

  async explore(): Promise<void> {
    console.log(`🔍 Exploring: ${this.rscPath}`);
    console.log(`📁 Output: ${this.outputDir}\n`);

    // Create output directory
    fs.mkdirSync(this.outputDir, { recursive: true });
    
    // Parse the RSC file
    let rscData;
    try {
      // Try to parse as raw RSC file first
      rscData = parseRscFile(this.rscPath);
      console.log(`✅ Parsed raw RSC file: ${rscData.entries.length} entries`);
    } catch (e) {
      // Fall back to JSON
      console.log(`ℹ️  Falling back to JSON format`);
      const jsonData = JSON.parse(fs.readFileSync(this.rscPath, "utf-8"));
      rscData = { entries: jsonData.entries.map((e: any) => ({
        type: e.type,
        index: e.index,
        size: e.size,
        data: Buffer.from(e.dataHex.replace(/\.\.\.$/, ""), "hex"),
      }))};
    }

    // Process entries
    let processed = 0;
    let found = 0;

    for (const entry of rscData.entries) {
      if (this.options.entry && !entry.type.includes(this.options.entry)) {
        continue;
      }

      // Skip small entries unless explicitly requested
      if (!this.options.all && entry.size < 100) {
        continue;
      }

      processed++;
      
      console.log(`\n📦 Processing ${entry.type}_${entry.index} (${entry.size} bytes)`);

      // Try different interpretations
      const results = await this.tryInterpretations(entry, entry.data);
      
      if (results.length > 0) {
        found += results.length;
        console.log(`  ✅ Generated ${results.length} files`);
      } else {
        console.log(`  ❌ No output generated`);
      }
    }

    console.log(`\n✅ Complete!`);
    console.log(`   Processed: ${processed} entries`);
    console.log(`   Files generated: ${found}`);
    console.log(`   Output: ${this.outputDir}`);
  }

  private async tryInterpretations(entry: any, data: Buffer): Promise<string[]> {
    const results: string[] = [];
    const baseName = `${entry.type}_${entry.index}`;

    // Always save raw data dump for manual inspection
    const rawPath = path.join(this.outputDir, `${baseName}_raw.bin`);
    fs.writeFileSync(rawPath, data);
    results.push(rawPath);
    console.log(` 📄 Raw data saved (${data.length} bytes)`);

    // Check for TSFO container
    const signature = data.slice(0, 4).toString("ascii").trim();
    if (signature === "TSFO" && data.length > 24) {
      console.log(` 📦 TSFO container detected`);
      const containerResults = await this.extractFromTSFOContainer(entry, data, baseName);
      results.push(...containerResults);
      return results;
    }

    // Strategy 1: Try common texture sizes with indexed format (8-bit)
    const commonSizes = [
      { w: 64, h: 64 },
      { w: 128, h: 128 },
      { w: 256, h: 256 },
      { w: 64, h: 128 },
      { w: 128, h: 64 },
      { w: 256, h: 128 },
      { w: 128, h: 256 },
      { w: 32, h: 32 },
      { w: 32, h: 64 },
    ];

    if (this.options.width && this.options.height) {
      commonSizes.unshift({ 
        w: parseInt(this.options.width), 
        h: parseInt(this.options.height) 
      });
    }

    for (const size of commonSizes) {
      const expectedSize = size.w * size.h;
      
      if (data.length >= expectedSize) {
        // Try as indexed (palette-based)
        const indexedPath = path.join(
          this.outputDir, 
          `${baseName}_indexed_${size.w}x${size.h}.png`
        );
        
        try {
          await this.saveAsIndexed(data, size.w, size.h, indexedPath);
          results.push(indexedPath);
          console.log(`    ✓ ${size.w}x${size.h} indexed`);
        } catch (e) {
          // Ignore errors
        }

        // Try as grayscale
        const grayPath = path.join(
          this.outputDir,
          `${baseName}_gray_${size.w}x${size.h}.png`
        );
        
        try {
          await this.saveAsGrayscale(data, size.w, size.h, grayPath);
          // Save all attempts, but only count those with variation
          results.push(grayPath);
          if (this.hasImageVariation(data.slice(0, expectedSize))) {
            console.log(`    ✓ ${size.w}x${size.h} grayscale (has variation)`);
          } else {
            console.log(`    ? ${size.w}x${size.h} grayscale (low variation)`);
          }
        } catch (e) {
          // Ignore
        }
      }
    }

    // Strategy 2: Try RGB/RGBA formats
    for (const size of commonSizes) {
      // RGB (3 bytes per pixel)
      const rgbSize = size.w * size.h * 3;
      if (data.length >= rgbSize) {
        const rgbPath = path.join(
          this.outputDir,
          `${baseName}_rgb_${size.w}x${size.h}.png`
        );
        
        try {
          await this.saveAsRGB(data, size.w, size.h, rgbPath);
          if (this.hasImageVariation(data.slice(0, rgbSize))) {
            results.push(rgbPath);
            console.log(`    ✓ ${size.w}x${size.h} RGB`);
          }
        } catch (e) {
          // Ignore
        }
      }

      // RGBA (4 bytes per pixel)
      const rgbaSize = size.w * size.h * 4;
      if (data.length >= rgbaSize) {
        const rgbaPath = path.join(
          this.outputDir,
          `${baseName}_rgba_${size.w}x${size.h}.png`
        );
        
        try {
          await this.saveAsRGBA(data, size.w, size.h, rgbaPath);
          if (this.hasImageVariation(data.slice(0, rgbaSize))) {
            results.push(rgbaPath);
            console.log(`    ✓ ${size.w}x${size.h} RGBA`);
          }
        } catch (e) {
          // Ignore
        }
      }
    }

    // Strategy 3: Look for embedded images (search for common patterns)
    const embeddedResults = await this.findEmbeddedImages(entry, data, baseName);
    results.push(...embeddedResults);

    return results;
  }

  private hasImageVariation(data: Buffer): boolean {
    // Check if data has enough variation to be an image (not all same value)
    const uniqueValues = new Set();
    for (let i = 0; i < Math.min(1000, data.length); i++) {
      uniqueValues.add(data[i]);
      if (uniqueValues.size > 10) return true;
    }
    return uniqueValues.size > 5; // Need at least 5 different values
  }

  private async saveAsIndexed(data: Buffer, width: number, height: number, outputPath: string): Promise<void> {
    // Create a simple palette (grayscale for now)
    const png = new PNG({ width, height });
    
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        const pixelIdx = data[idx] || 0;
        const offset = (y * width + x) * 4;
        
        // Use pixel index as grayscale value
        png.data[offset] = pixelIdx;
        png.data[offset + 1] = pixelIdx;
        png.data[offset + 2] = pixelIdx;
        png.data[offset + 3] = 255;
      }
    }

    fs.writeFileSync(outputPath, PNG.sync.write(png));
  }

  private async saveAsGrayscale(data: Buffer, width: number, height: number, outputPath: string): Promise<void> {
    const png = new PNG({ width, height });
    
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        const gray = data[idx] || 0;
        const offset = (y * width + x) * 4;
        
        png.data[offset] = gray;
        png.data[offset + 1] = gray;
        png.data[offset + 2] = gray;
        png.data[offset + 3] = 255;
      }
    }

    fs.writeFileSync(outputPath, PNG.sync.write(png));
  }

  private async saveAsRGB(data: Buffer, width: number, height: number, outputPath: string): Promise<void> {
    const png = new PNG({ width, height });
    
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 3;
        const offset = (y * width + x) * 4;
        
        png.data[offset] = data[idx] || 0;
        png.data[offset + 1] = data[idx + 1] || 0;
        png.data[offset + 2] = data[idx + 2] || 0;
        png.data[offset + 3] = 255;
      }
    }

    fs.writeFileSync(outputPath, PNG.sync.write(png));
  }

  private async saveAsRGBA(data: Buffer, width: number, height: number, outputPath: string): Promise<void> {
    const png = new PNG({ width, height });
    
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        const offset = (y * width + x) * 4;
        
        png.data[offset] = data[idx] || 0;
        png.data[offset + 1] = data[idx + 1] || 0;
        png.data[offset + 2] = data[idx + 2] || 0;
        png.data[offset + 3] = data[idx + 3] || 255;
      }
    }

    fs.writeFileSync(outputPath, PNG.sync.write(png));
  }

  private async findEmbeddedImages(entry: any, data: Buffer, baseName: string): Promise<string[]> {
    const results: string[] = [];
    
    // Look for patterns that might indicate image headers
    // Common: specific byte sequences at start of texture data
    
    // Try to find potential width/height values in header
    if (data.length >= 8) {
      const view = new DataView(data.buffer, data.byteOffset);
      const w1 = view.getUint32(0, true);
      const w2 = view.getUint32(4, true);
      
      // Check if these look like reasonable dimensions
      if (this.isReasonableDimension(w1) && this.isReasonableDimension(w2)) {
        const calculatedSize = w1 * w2;
        if (calculatedSize > 0 && calculatedSize * 1 <= data.length) {
          console.log(`    🔍 Found potential dimensions in header: ${w1}x${w2}`);
        }
      }
    }

    return results;
  }

  private isReasonableDimension(n: number): boolean {
    return n >= 4 && n <= 1024 && (n & (n - 1)) === 0; // Power of 2
  }

  private async extractFromTSFOContainer(entry: any, data: Buffer, baseName: string): Promise<string[]> {
    const results: string[] = [];
    
    // Parse TSFO header
    const fileListOffset = data.readUInt32LE(16);
    const dataOffset = data.readUInt32LE(20);
    const entryCount = Math.floor(dataOffset / 32);
    
    console.log(`   TSFO entries: ${entryCount}, data offset: ${dataOffset}`);
    
    // The actual image data is typically after the TSFO header
    // Check for TADP marker at dataOffset
    if (dataOffset + 4 <= data.length) {
      const marker = data.slice(dataOffset, dataOffset + 4).toString("ascii").trim();
      console.log(`   Marker at offset ${dataOffset}: "${marker}"`);
      
      if (marker === "TADP") {
        // Skip TADP marker, image data starts at dataOffset + 4
        const imageData = data.slice(dataOffset + 4);
        console.log(`   TADP section: ${imageData.length} bytes of image data`);
        
        // Try common sizes
        const sizes = [
          { w: 64, h: 64 },
          { w: 128, h: 128 },
          { w: 128, h: 64 },
          { w: 64, h: 128 },
          { w: 32, h: 32 },
          { w: 32, h: 64 },
          { w: 64, h: 32 },
        ];
        
        for (const size of sizes) {
          const expectedSize = size.w * size.h;
          if (imageData.length >= expectedSize) {
            // Try 8-bit indexed
            const indexedPath = path.join(
              this.outputDir,
              `${baseName}_TADP_indexed_${size.w}x${size.h}.png`
            );
            
            try {
              await this.saveAsIndexed(imageData, size.w, size.h, indexedPath);
              results.push(indexedPath);
              console.log(`   ✓ ${size.w}x${size.h} TADP indexed`);
            } catch (e) {
              // Ignore
            }
            
            // Try with palette
            const palettePath = path.join(__dirname, "../output/palette/palette.json");
            if (fs.existsSync(palettePath)) {
              const palette = JSON.parse(fs.readFileSync(palettePath, "utf-8"));
              const palettedPath = path.join(
                this.outputDir,
                `${baseName}_TADP_paletted_${size.w}x${size.h}.png`
              );
              
              try {
                await this.saveAsPaletted(imageData, size.w, size.h, palette, palettedPath);
                results.push(palettedPath);
                console.log(`   ✓ ${size.w}x${size.h} TADP paletted`);
              } catch (e) {
                // Ignore
              }
            }
            
            // Try RGB565
            const rgb565Size = size.w * size.h * 2;
            if (imageData.length >= rgb565Size) {
              const rgbPath = path.join(
                this.outputDir,
                `${baseName}_TADP_rgb565_${size.w}x${size.h}.png`
              );
              
              try {
                await this.saveAsRGB565(imageData, size.w, size.h, rgbPath);
                results.push(rgbPath);
                console.log(`   ✓ ${size.w}x${size.h} TADP RGB565`);
              } catch (e) {
                // Ignore
              }
            }
          }
        }
      }
    }
    
    // Also try the whole data as image (skip container header)
    const imageData = data.slice(dataOffset);
    const sizes = [
      { w: 64, h: 64 },
      { w: 128, h: 128 },
      { w: 128, h: 64 },
      { w: 64, h: 128 },
      { w: 32, h: 32 },
    ];
    
    for (const size of sizes) {
      const expectedSize = size.w * size.h;
      if (imageData.length >= expectedSize) {
        const indexedPath = path.join(
          this.outputDir,
          `${baseName}_container_${size.w}x${size.h}.png`
        );
        
        try {
          await this.saveAsIndexed(imageData, size.w, size.h, indexedPath);
          results.push(indexedPath);
          console.log(`   ✓ ${size.w}x${size.h} container indexed`);
        } catch (e) {
          // Ignore
        }
      }
    }
    
    return results;
  }

  private async saveAsPaletted(
    data: Buffer,
    width: number,
    height: number,
    palette: Array<{r: number, g: number, b: number}>,
    outputPath: string
  ): Promise<void> {
    const png = new PNG({ width, height });
    
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        const pixelIndex = data[idx] || 0;
        const offset = (y * width + x) * 4;
        
        if (pixelIndex === 0) {
          // Transparent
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
    
    fs.writeFileSync(outputPath, PNG.sync.write(png));
  }

  private async saveAsRGB565(
    data: Buffer,
    width: number,
    height: number,
    outputPath: string
  ): Promise<void> {
    const png = new PNG({ width, height });
    
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 2;
        const pixel = data.readUInt16LE(idx);
        // RGB565: RRRRRGGGGGGBBBBB
        const r = ((pixel >> 11) & 0x1F) << 3;
        const g = ((pixel >> 5) & 0x3F) << 2;
        const b = (pixel & 0x1F) << 3;
        const offset = (y * width + x) * 4;
        png.data[offset] = r;
        png.data[offset + 1] = g;
        png.data[offset + 2] = b;
        png.data[offset + 3] = 255;
      }
    }
    
    fs.writeFileSync(outputPath, PNG.sync.write(png));
  }
}

// Parse arguments
function parseArgs() {
  const args = process.argv.slice(2);
  const options: any = {};
  let rscFile = "";
  let outputDir = path.join(__dirname, "../output/experimental");

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    
    if (arg.startsWith("--")) {
      const [key, value] = arg.substring(2).split("=");
      options[key] = value || "true";
    } else if (!rscFile) {
      rscFile = arg;
    }
  }

  if (options.output) {
    outputDir = options.output;
  }

  return { rscFile, outputDir, options };
}

async function main() {
  const { rscFile, outputDir, options } = parseArgs();

  if (!rscFile) {
    console.log("🔬 RSC Texture Explorer");
    console.log("Usage: npx ts-node tools/rsc-texture-explorer.ts <rsc_json_file> [options]");
    console.log("\nOptions:");
    console.log("  --width=N      Try specific width");
    console.log("  --height=N     Try specific height");
    console.log("  --entry=NAME   Process specific entry type");
    console.log("  --output=DIR   Output directory");
    console.log("\nExamples:");
    console.log("  npx ts-node tools/rsc-texture-explorer.ts output/DATA/RSC/FAMILIES_parsed.json");
    console.log("  npx ts-node tools/rsc-texture-explorer.ts output/DATA/RSC/GLOBAL_parsed.json --width=256 --height=256");
    process.exit(1);
  }

  if (!fs.existsSync(rscFile)) {
    console.error(`❌ File not found: ${rscFile}`);
    process.exit(1);
  }

  const explorer = new RscTextureExplorer(rscFile, outputDir, options);
  await explorer.explore();
}

main().catch(err => {
  console.error("❌ Error:", err);
  process.exit(1);
});
