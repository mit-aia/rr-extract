import * as fs from "fs";
import * as path from "path";
import sharp from "sharp";
import { DatExtractor } from "./extractor/dat-extractor";
import { DatToSpritesheet, PaletteColor } from "./converter/dat-to-spritesheet";
import { PaletteConverter } from "./palette-tool";
import { RscExtractor } from "./extractor/rsc-extractor";
import { getLUTLoader } from "./utils/lut-loader";
import { TrackParser } from "./converter/track-parser";
import { CarParser } from "./parser/car-parser";
import { RscParser } from "./parser/rsc-parser";

// Supported extensions and their handlers
const SUPPORTED_EXTENSIONS = [".DAT", ".MIP", ".RSC", ".CRS", ".RAW", ".RRI", ".CAR"];
const EXCLUDED_EXTENSIONS = [
  ".EXE",
  ".DLL",
  ".REG",
  ".TXT",
  ".AVI",
  ".WAV",
  ".LOG",
  ".HLP",
];

function getAllFiles(dirPath: string, arrayOfFiles: string[] = []): string[] {
  const files = fs.readdirSync(dirPath);

  files.forEach((file) => {
    const fullPath = path.join(dirPath, file);
    if (fs.statSync(fullPath).isDirectory()) {
      getAllFiles(fullPath, arrayOfFiles);
    } else {
      arrayOfFiles.push(fullPath);
    }
  });

  return arrayOfFiles;
}

// Biker sprites that support palette swapping (HIBOB = high-res, LOBOB = low-res)
const PALETTE_SWAPPABLE_BIKERS = ["HIBOB", "LOBOB"];

function processDatOrMip(
  inputPath: string,
  dumpDir: string,
  outputDir: string,
  projectRoot: string,
  palette: PaletteColor[],
) {
  console.log(`Processing Graphic: ${inputPath}`);
  const buffer = fs.readFileSync(inputPath);
  const baseName = path.basename(inputPath, path.extname(inputPath));
  const extractor = new DatExtractor(buffer);
  const frames = extractor.extract();

  if (frames.length === 0) return;

  // 1. Dump Raw Frames
  // Calculate relative dump path
  const pathParts = inputPath.split(path.sep);
  const gameIndex = pathParts.lastIndexOf("game");
  let relativePath = baseName;
  if (gameIndex !== -1) {
    // .../game/DATA/BIKERS/LOCOP.DAT -> DATA/BIKERS/LOCOP
    const relParts = pathParts.slice(gameIndex + 1);
    relParts[relParts.length - 1] = baseName;
    relativePath = path.join(...relParts);
  }

  const fileDumpDir = path.join(dumpDir, relativePath);
  if (!fs.existsSync(fileDumpDir))
    fs.mkdirSync(fileDumpDir, { recursive: true });

  frames.forEach((frame, index) => {
    const fileName = `frame_${index.toString().padStart(3, "0")}_off${frame.offset.toString(16).toUpperCase()}.raw`;
    fs.writeFileSync(path.join(fileDumpDir, fileName), frame.data);
  });

  // 2. Generate PNG (using LUT-based rendering for HIBOB/LOBOB)
  const isBikerSprite = PALETTE_SWAPPABLE_BIKERS.includes(baseName.toUpperCase());
  const converter = new DatToSpritesheet(frames, palette, {
    indexMapMode: isBikerSprite,
    // useLUT: isBikerSprite, // Enable LUT for biker sprites
    bikeId: 0, // Use Bike 0 (base) for the main export
  });
  const imageBuffer = converter.generate();

  const finalOutputFile = path.join(outputDir, relativePath + ".png");
  const finalOutputDir = path.dirname(finalOutputFile);

  if (!fs.existsSync(finalOutputDir))
    fs.mkdirSync(finalOutputDir, { recursive: true });
  fs.writeFileSync(finalOutputFile, imageBuffer);
  console.log(`Saved: ${finalOutputFile}`);

  // 3. Generate all bike palette variations for swappable biker sprites
  if (PALETTE_SWAPPABLE_BIKERS.includes(baseName.toUpperCase())) {
    console.log(`\nGenerating all 15 bike color variations for ${baseName}...`);
    const bikeVariationsDir = path.join(outputDir, relativePath);
    const variationFiles = converter.generateAllBikeVariations(
      palette,
      bikeVariationsDir,
      baseName.toLowerCase(),
    );
    console.log(
      `Created ${variationFiles.length - 1} bike variations + metadata\n`,
    );
  }
}

const getRelativePathFromGame = (inputPath: string): string => {
  const pathParts = inputPath.split(path.sep);
  const gameIndex = pathParts.lastIndexOf("game");
  if (gameIndex === -1)
    return path.basename(inputPath, path.extname(inputPath));
  const relParts = pathParts.slice(gameIndex + 1);
  return path.dirname(path.join(...relParts));
};

function processRsc(inputPath: string, dumpDir: string, outputDir: string) {
  console.log(`Processing Resource: ${inputPath}`);
  const buffer = fs.readFileSync(inputPath);
  const extractor = new RscExtractor(buffer);

  // Calculate relative dump path
  const pathParts = inputPath.split(path.sep);
  const gameIndex = pathParts.lastIndexOf("game");
  let relativePath = path.basename(inputPath);

  if (gameIndex !== -1) {
    const relParts = pathParts.slice(gameIndex + 1);
    relativePath = path.join(...relParts);
  }

  const fullOutputPath = path.join(dumpDir, relativePath);
  const targetDir = path.dirname(fullOutputPath);
  const targetName = path.basename(fullOutputPath);

  if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

  // Extract raw fragments
  extractor.extractToDisk(targetDir, targetName);
  console.log(`  Extracted raw fragments to: ${fullOutputPath}`);

  // Also parse to JSON for consumable format
  try {
    const parser = new RscParser(inputPath);
    const result = parser.toJSON();
    
    const jsonOutputDir = path.join(outputDir, "DATA", "RSC");
    const jsonFileName = path.basename(inputPath, ".RSC") + "_parsed.json";
    const jsonPath = path.join(jsonOutputDir, jsonFileName);
    
    if (!fs.existsSync(jsonOutputDir)) {
      fs.mkdirSync(jsonOutputDir, { recursive: true });
    }
    
    fs.writeFileSync(jsonPath, JSON.stringify(result, null, 2));
    console.log(`  Parsed to JSON: ${jsonPath}`);
    console.log(`    Entries: ${result.entries.length}`);
  } catch (err: any) {
    console.error(`  Failed to parse to JSON: ${err.message}`);
  }
}

async function processRri(inputPath: string, dumpDir: string, outputDir: string) {
  console.log(`Processing RRI: ${inputPath}`);
  const buffer = fs.readFileSync(inputPath);
  const basename = path.basename(inputPath, ".RRI");
  
  // Only output PNG to output directory (preferred format)
  const pngOutputPath = path.join(outputDir, getRelativePathFromGame(inputPath));
  const pngFilePath = path.join(pngOutputPath, `${basename}.png`);
  
  if (!fs.existsSync(path.dirname(pngFilePath)))
    fs.mkdirSync(path.dirname(pngFilePath), { recursive: true });
  
  try {
    await sharp(buffer).png({
      compressionLevel: 9,
      quality: 100,
    }).toFile(pngFilePath);
    console.log(`  Saved as PNG: ${pngFilePath}`);
  } catch (err: any) {
    console.error(`  Failed to convert to PNG: ${err.message}`);
  }
}

function processCar(inputPath: string, outputDir: string) {
  console.log(`Processing CAR: ${inputPath}`);
  
  try {
    const parser = new CarParser(inputPath);
    const result = parser.parse();
    
    // Write JSON output
    const jsonOutputPath = path.join(outputDir, "DATA", "CARS");
    const jsonFilePath = path.join(jsonOutputPath, `${result.trackName}.json`);
    
    if (!fs.existsSync(path.dirname(jsonFilePath)))
      fs.mkdirSync(path.dirname(jsonFilePath), { recursive: true });
    
    fs.writeFileSync(jsonFilePath, JSON.stringify(result, null, 2));
    
    console.log(`  Parsed: ${result.chunks.length} chunks, ${result.vehicles.length} vehicles`);
    console.log(`  JSON: ${jsonFilePath}`);
  } catch (err: any) {
    console.error(`  Failed to parse CAR: ${err.message}`);
  }
}

function processCourses(dumpDir: string, outputDir: string) {
  const coursesDumpDir = path.join(dumpDir, "DATA", "COURSES");
  const coursesOutputDir = path.join(outputDir, "DATA", "COURSES");

  if (!fs.existsSync(coursesDumpDir)) {
    console.log("No courses directory found, skipping course processing.");
    return;
  }

  // Ensure output directory exists
  if (!fs.existsSync(coursesOutputDir)) {
    fs.mkdirSync(coursesOutputDir, { recursive: true });
  }

  // Find all course directories (e.g., CITY.CRS, HIWAY.CRS)
  const courseFolders = fs.readdirSync(coursesDumpDir).filter((f) => {
    const fullPath = path.join(coursesDumpDir, f);
    return fs.statSync(fullPath).isDirectory();
  });

  if (courseFolders.length === 0) {
    console.log("No course directories found.");
    return;
  }

  console.log(`\nProcessing ${courseFolders.length} courses...`);

  courseFolders.forEach((courseFolder) => {
    const coursePath = path.join(coursesDumpDir, courseFolder);
    const courseName = path.basename(courseFolder, path.extname(courseFolder));

    console.log(`  Processing Course: ${courseName}`);

    try {
      const parser = new TrackParser(coursePath, courseName);
      const trackData = parser.parse();

      const jsonPath = path.join(coursesOutputDir, `${courseName}.json`);
      fs.writeFileSync(jsonPath, JSON.stringify(trackData, null, 2));

      console.log(`    - Segments: ${trackData.segments.length}`);
      console.log(`    - Objects: ${trackData.objects.length}`);
      console.log(`    - Saved to: ${jsonPath}`);
    } catch (err: any) {
      console.error(`    - Failed: ${err.message}`);
    }
  });
}

/**
 * Main Entry Point for Road Rash Asset Extraction
 */
async function main(): Promise<void> {
  const projectRoot = path.resolve(__dirname, "..");
  // Default to ../game if no arg provided
  const args = process.argv.slice(2);
  const searchDir =
    args.length > 0
      ? path.resolve(args[0])
      : path.resolve(projectRoot, "../game");

  const dumpDir = path.join(projectRoot, "dump");
  const outputDir = path.join(projectRoot, "output");

  [dumpDir, outputDir].forEach((dir) => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  });

  if (!fs.existsSync(searchDir)) {
    console.error(`Directory not found: ${searchDir}`);
    return;
  }

  // ---------------------------------------------------------
  // 0. Ensure Palette Exists & Load It (Global)
  // ---------------------------------------------------------
  const paletteOutputDir = path.join(outputDir, "palette");
  const paletteJsonPath = path.join(paletteOutputDir, "palette.json");
  const paletteRawPath = path.join(projectRoot, "../game/DATA/PALETTE.RAW"); // Try hardcoded location

  if (!fs.existsSync(paletteJsonPath)) {
    if (fs.existsSync(paletteRawPath)) {
      console.log("Generating Palette...");
      if (!fs.existsSync(paletteOutputDir))
        fs.mkdirSync(paletteOutputDir, { recursive: true });
      new PaletteConverter(fs.readFileSync(paletteRawPath), paletteOutputDir);
    } else {
      console.warn(
        `Warning: PALETTE.RAW not found at ${paletteRawPath}. Skipping palette generation.`,
      );
    }
  }

  let palette: PaletteColor[] = [];
  if (fs.existsSync(paletteJsonPath)) {
    try {
      palette = JSON.parse(fs.readFileSync(paletteJsonPath, "utf-8"));
      console.log(`Loaded palette with ${palette.length} colors.`);
    } catch (e) {
      console.error("Failed to parse palette.json");
    }
  }

  // ---------------------------------------------------------
  // 0.5. Load LUTs for correct sprite color rendering
  // ---------------------------------------------------------
  const lutJsonPath = path.join(projectRoot, "luts.json");
  const lutLoader = getLUTLoader();
  if (fs.existsSync(lutJsonPath)) {
    lutLoader.load(lutJsonPath);
    console.log("LUTs loaded successfully - HIBOB colors will be correct!");
  } else {
    console.warn(`Warning: luts.json not found at ${lutJsonPath}.`);
    console.warn("HIBOB sprites will have incorrect colors.");
    console.warn("Run the LUT extraction first or ensure luts.json exists.");
  }

  // ---------------------------------------------------------
  // 1. Scan & Process
  // ---------------------------------------------------------
  console.log(`Scanning ${searchDir}...`);
  const allFiles = getAllFiles(searchDir);

  // Process files sequentially to handle async operations
  for (const file of allFiles) {
    const ext = path.extname(file).toUpperCase();

    if (EXCLUDED_EXTENSIONS.includes(ext)) continue;

    if (!SUPPORTED_EXTENSIONS.includes(ext)) {
      console.log(`Skipping unsupported: ${path.basename(file)}`);
      continue;
    }

    try {
      if (ext === ".DAT" || ext === ".MIP") {
        processDatOrMip(file, dumpDir, outputDir, projectRoot, palette);
      } else if (ext === ".RSC" || ext === ".CRS") {
        processRsc(file, dumpDir, outputDir);
      } else if (ext === ".RRI") {
        await processRri(file, dumpDir, outputDir);
      } else if (ext === ".CAR") {
        processCar(file, outputDir);
      }
    } catch (err: any) {
      console.error(`Failed to process ${file}: ${err.message}`);
      console.error(err.stack);
    }
  }

  console.log("Batch extraction complete.");

  // ---------------------------------------------------------
  // 2. Process Course Data (requires RSC extraction first)
  // ---------------------------------------------------------
  processCourses(dumpDir, outputDir);
}

main();
