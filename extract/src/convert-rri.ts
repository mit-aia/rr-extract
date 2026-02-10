#!/usr/bin/env ts-node
/**
 * RRI File Converter
 * 
 * Road Rash stores JPEG images with .RRI extension.
 * This script:
 * 1. Copies RRI files as .jpg (they already are JPEGs)
 * 2. Converts them to PNG format for lossless preservation
 * 
 * Usage: npx ts-node src/convert-rri.ts [game_directory]
 */

import * as fs from "fs";
import * as path from "path";
import sharp from "sharp";

interface RRIFile {
  sourcePath: string;
  relativePath: string;
  filename: string;
}

function getAllRRIFiles(dirPath: string): RRIFile[] {
  const files: RRIFile[] = [];
  
  function scanDir(dir: string, relativePath: string = ""): void {
    const entries = fs.readdirSync(dir);
    
    for (const entry of entries) {
      const fullPath = path.join(dir, entry);
      const relPath = path.join(relativePath, entry);
      
      if (fs.statSync(fullPath).isDirectory()) {
        scanDir(fullPath, relPath);
      } else if (entry.toUpperCase().endsWith(".RRI")) {
        files.push({
          sourcePath: fullPath,
          relativePath: relativePath,
          filename: entry,
        });
      }
    }
  }
  
  scanDir(dirPath);
  return files;
}

async function convertRRI(
  rriFile: RRIFile,
  outputDir: string
): Promise<{ jpg: string; png: string } | null> {
  const basename = path.basename(rriFile.filename, ".RRI");
  const outputSubdir = path.join(outputDir, rriFile.relativePath);
  
  // Ensure output directory exists
  fs.mkdirSync(outputSubdir, { recursive: true });
  
  const jpgPath = path.join(outputSubdir, `${basename}.jpg`);
  const pngPath = path.join(outputSubdir, `${basename}.png`);
  
  try {
    // Step 1: Copy as JPG (it's already a JPEG)
    fs.copyFileSync(rriFile.sourcePath, jpgPath);
    
    // Step 2: Convert to PNG using Sharp
    await sharp(rriFile.sourcePath).png({
      compressionLevel: 9, // Maximum compression
      quality: 100, // Lossless PNG
    }).toFile(pngPath);
    
    console.log(`  ✓ ${rriFile.filename} → ${basename}.jpg + ${basename}.png`);
    
    return { jpg: jpgPath, png: pngPath };
  } catch (err: any) {
    console.error(`  ✗ ${rriFile.filename}: ${err.message}`);
    return null;
  }
}

async function main(): Promise<void> {
  const projectRoot = path.resolve(__dirname, "..");
  const args = process.argv.slice(2);
  const searchDir = args.length > 0 
    ? path.resolve(args[0]) 
    : path.resolve(projectRoot, "../game/IMAGES");
  const outputDir = path.join(projectRoot, "output", "IMAGES");
  
  if (!fs.existsSync(searchDir)) {
    console.error(`Directory not found: ${searchDir}`);
    process.exit(1);
  }
  
  console.log(`Scanning ${searchDir} for .RRI files...\n`);
  const rriFiles = getAllRRIFiles(searchDir);
  console.log(`Found ${rriFiles.length} RRI files\n`);
  
  if (rriFiles.length === 0) {
    console.log("No RRI files found.");
    return;
  }
  
  console.log("Converting RRI files...");
  console.log("=".repeat(60));
  
  let successCount = 0;
  let failCount = 0;
  
  for (const rriFile of rriFiles) {
    const result = await convertRRI(rriFile, outputDir);
    if (result) {
      successCount++;
    } else {
      failCount++;
    }
  }
  
  console.log("=".repeat(60));
  console.log(`\nConversion complete!`);
  console.log(`  ✓ Success: ${successCount}`);
  console.log(`  ✗ Failed: ${failCount}`);
  console.log(`\nOutput directory: ${outputDir}`);
}

main().catch(err => {
  console.error("Fatal error:", err);
  process.exit(1);
});
