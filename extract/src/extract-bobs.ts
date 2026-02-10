#!/usr/bin/env ts-node
/**
 * BOB File Extractor
 * 
 * Extracts .BOB texture files from Road Rash (1996 PC) in two steps:
 * 1. Dumps raw BOB files to dump/ folder
 * 2. Converts dumped BOBs to PNG with transparency
 * 
 * Usage: npx ts-node src/extract-bobs.ts [game_directory]
 */

import * as fs from "fs";
import * as path from "path";
import { PNG } from "pngjs";

interface BOBMetadata {
  filename: string;
  width: number;
  height: number;
  description: string;
}

interface PaletteColor {
  r: number;
  g: number;
  b: number;
}

const KNOWN_DIMENSIONS: Record<string, { width: number; height: number }> = {
  // Mattes and overlays
  "MATTE.BOB": { width: 640, height: 480 },
  
  // Cloud textures
  "BIGCLOUD.BOB": { width: 512, height: 256 },
  "LILCLOUD.BOB": { width: 256, height: 128 },
  
  // Speedometers - actual sizes from file analysis
  "BIGMETER.BOB": { width: 380, height: 32 },
  "LILMETER.BOB": { width: 95, height: 32 },
  
  // Horizons - CONFIRMED: 720x320 (2.25:1) aspect ratio
  // High-res: 720x320 = 230,400 bytes
  // Low-res: 360x160 = 57,600 bytes
};

function inferDimensions(filename: string, size: number): { width: number; height: number } | null {
  const basename = path.basename(filename).toUpperCase();
  
  // First: check exact filename match
  if (KNOWN_DIMENSIONS[basename]) {
    const known = KNOWN_DIMENSIONS[basename];
    if (known.width * known.height === size) {
      return known;
    }
  }
  
  // Second: check for dashboard patterns based on naming
  // Dashboard naming: KH=km/h, MH=mph, HI=high-res, LO=low-res
  const isHighRes = basename.includes("HIDASH");
  const isLowRes = basename.includes("LODASH");
  
  if (isHighRes) {
    // High-res dashboards: full width, ~1/4 screen height
    // Try common high-res sizes
    const candidates = [
      { width: 640, height: 121 }, { width: 640, height: 120 }, { width: 640, height: 119 },
      { width: 640, height: 240 }, { width: 640, height: 238 },
      { width: 320, height: 240 }, { width: 320, height: 238 },
    ];
    for (const c of candidates) {
      if (c.width * c.height === size) return c;
    }
  }
  
  if (isLowRes) {
    // Low-res dashboards: 320px wide, ~60-64px tall
    // Half screen width, reasonable dashboard height
    const candidates = [
      { width: 320, height: 61 }, // SPORT bikes
      { width: 320, height: 60 }, // RAT/SUPER bikes
      { width: 305, height: 64 }, // Alternative SPORT
      { width: 300, height: 64 }, // Alternative RAT/SUPER
    ];
    for (const c of candidates) {
      if (c.width * c.height === size) return c;
    }
  }
  
  // Third: check if it's a horizon
  // Horizons are ultra-wide panoramic backdrop images for racing tracks
  // CONFIRMED: 720x320 = 2.25:1 (9:4) aspect ratio
  // High-res: 720x320 = 230,400 bytes
  // Low-res: 360x160 = 57,600 bytes (half dimensions)
  const isHorizon = basename.includes("CITY") || basename.includes("NAPA") || 
                    basename.includes("PCH") || basename.includes("PENIN") || 
                    basename.includes("SIERRA");
  if (isHorizon) {
    const isLowResH = basename.startsWith("L");
    // Only try the confirmed correct dimensions
    const candidates = isLowResH 
      ? [{ width: 360, height: 160 }] // Low-res: 360x160 (2.25:1)
      : [{ width: 720, height: 320 }]; // High-res: 720x320 (2.25:1)
    for (const c of candidates) {
      if (c.width * c.height === size) return c;
    }
  }

// Fourth: check for meter patterns
  const isMeter = basename.includes("METER");
  if (isMeter) {
    const isBig = basename.includes("BIG");
    const candidates = isBig
      ? [{ width: 380, height: 32 }, { width: 320, height: 38 }, { width: 160, height: 76 }]
      : [{ width: 190, height: 16 }, { width: 160, height: 19 }, 
          { width: 95, height: 32 }, { width: 80, height: 38 }];
    for (const c of candidates) {
      if (c.width * c.height === size) return c;
    }
  }
  
  // Last resort: factorize size
  for (let w = 640; w >= 64; w--) {
    if (size % w === 0) {
      const h = size / w;
      if (h >= 32 && h <= 480) {
        return { width: w, height: h };
      }
    }
  }
  
  return null;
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

function getAllBOBFiles(dirPath: string): string[] {
  const files: string[] = [];
  
  function scanDir(dir: string): void {
    fs.readdirSync(dir).forEach((file) => {
      const fullPath = path.join(dir, file);
      if (fs.statSync(fullPath).isDirectory()) {
        scanDir(fullPath);
      } else if (file.toUpperCase().endsWith(".BOB")) {
        files.push(fullPath);
      }
    });
  }
  
  scanDir(dirPath);
  return files;
}

function dumpBOBs(bobFiles: string[], searchDir: string, dumpDir: string): BOBMetadata[] {
  console.log("\n=== STEP 1: Dumping raw BOB files ===\n");
  
  const metadata: BOBMetadata[] = [];
  let count = 0;
  
  bobFiles.forEach((bobPath) => {
    const basename = path.basename(bobPath);
    const relativePath = bobPath.replace(searchDir + path.sep, "");
    const dumpPath = path.join(dumpDir, relativePath);
    
    fs.mkdirSync(path.dirname(dumpPath), { recursive: true });
    
    try {
      const data = fs.readFileSync(bobPath);
      fs.writeFileSync(dumpPath, data);
      
      const dims = inferDimensions(basename, data.length);
      if (dims) {
        metadata.push({
          filename: basename,
          width: dims.width,
          height: dims.height,
          description: `${dims.width}x${dims.height}`,
        });
      }
      
      console.log(`  ✓ ${relativePath} (${data.length} bytes)`);
      count++;
    } catch (err: any) {
      console.error(`  ✗ ${relativePath}: ${err.message}`);
    }
  });
  
  // Save metadata
  const metaPath = path.join(dumpDir, "_bob_dump_metadata.json");
  fs.writeFileSync(metaPath, JSON.stringify({ count, files: metadata }, null, 2));
  
  console.log(`\nDumped ${count} BOB files to: ${dumpDir}`);
  console.log(`Metadata saved to: ${metaPath}`);
  
  return metadata;
}

function convertToPNG(dumpDir: string, outputDir: string, palette: PaletteColor[]): void {
  console.log("\n=== STEP 2: Converting dumped BOBs to PNG ===\n");
  
  let count = 0;
  
  // Find all dumped BOB files
  const bobFiles = getAllBOBFiles(dumpDir).filter(f => !f.includes("_metadata"));
  
  bobFiles.forEach((bobPath) => {
    const basename = path.basename(bobPath, ".BOB");
    const relativePath = path.relative(dumpDir, path.dirname(bobPath));
    const outputPath = path.join(outputDir, relativePath, `${basename}.png`);
    
    try {
      const data = fs.readFileSync(bobPath);
      const dims = inferDimensions(basename + ".BOB", data.length);
      
      if (!dims) {
        console.error(`  ✗ ${basename}: Cannot determine dimensions`);
        return;
      }
      
      // Create PNG with transparency
      const png = new PNG({
        width: dims.width,
        height: dims.height,
        colorType: 6, // RGBA
      });
      
      for (let y = 0; y < dims.height; y++) {
        for (let x = 0; x < dims.width; x++) {
          const idx = data[y * dims.width + x];
          const offset = (y * dims.width + x) * 4;
          
          if (idx === 0) {
            // Transparent
            png.data[offset] = 0;
            png.data[offset + 1] = 0;
            png.data[offset + 2] = 0;
            png.data[offset + 3] = 0;
          } else {
            // Palette color
            const color = palette[idx] || { r: idx, g: idx, b: idx };
            png.data[offset] = color.r;
            png.data[offset + 1] = color.g;
            png.data[offset + 2] = color.b;
            png.data[offset + 3] = 255;
          }
        }
      }
      
      fs.mkdirSync(path.dirname(outputPath), { recursive: true });
      fs.writeFileSync(outputPath, PNG.sync.write(png));
      
      console.log(`  ✓ ${basename}.BOB -> ${dims.width}x${dims.height} PNG`);
      count++;
    } catch (err: any) {
      console.error(`  ✗ ${basename}: ${err.message}`);
    }
  });
  
  console.log(`\nConverted ${count} files to PNG in: ${outputDir}`);
}

function main(): void {
  const projectRoot = path.resolve(__dirname, "..");
  const args = process.argv.slice(2);
  const searchDir = args.length > 0 ? path.resolve(args[0]) : path.resolve(projectRoot, "../game");
  // Note: BOB files already contain "IMAGES" in their paths (e.g., game/IMAGES/HORIZONS/)
  // So we don't add "IMAGES" here to avoid double IMAGES folders
  const dumpDir = path.join(projectRoot, "dump");
  const outputDir = path.join(projectRoot, "output");
  const palettePath = path.join(searchDir, "DATA", "PALETTE.RAW");
  
  if (!fs.existsSync(searchDir)) {
    console.error(`Directory not found: ${searchDir}`);
    process.exit(1);
  }
  
  console.log(`Scanning ${searchDir} for BOB files...`);
  const bobFiles = getAllBOBFiles(searchDir);
  console.log(`Found ${bobFiles.length} BOB files\n`);
  
  if (bobFiles.length === 0) {
    console.log("No BOB files found.");
    return;
  }
  
  // Step 1: Dump raw files
  dumpBOBs(bobFiles, searchDir, dumpDir);
  
  // Step 2: Convert to PNG
  const palette = loadPalette(palettePath);
  if (palette) {
    convertToPNG(dumpDir, outputDir, palette);
  } else {
    console.error("\nWarning: PALETTE.RAW not found. Skipping PNG conversion.");
  }
  
  console.log("\n=== Complete ===");
  console.log(`Dump: ${dumpDir}`);
  console.log(`PNG:  ${outputDir}`);
}

if (require.main === module) {
  main();
}
