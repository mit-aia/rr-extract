import * as fs from "fs";
import * as path from "path";
import { PNG } from "pngjs";
import { DatFrame } from "../extractor/dat-extractor";
import { LUTLoader, getLUTLoader } from "../utils/lut-loader";

/**
 * RGB color tuple
 */
export interface PaletteColor {
  r: number;
  g: number;
  b: number;
}

/**
 * Options for spritesheet generation
 */
export interface SpritesheetOptions {
  /** Palette offset (legacy, not used with LUT) */
  paletteOffset?: number;
  /** Index to treat as transparent (default: 0) */
  transparentIndex?: number;
  /** Output raw pixel indices instead of colors */
  indexMapMode?: boolean;
  /** Use LUT-based rendering for correct colors */
  useLUT?: boolean;
  /** Bike ID (0-14) for LUT remapping */
  bikeId?: number;
}

/**
 * Converts DAT frames to PNG spritesheets using LUT-based palette remapping.
 * 
 * Road Rash uses a LUT system (discovered by neparij) where:
 * 1. Sprite data contains indices 0-255
 * 2. Each bike has a 256-byte LUT in ROADRASH.EXE at offset 0x0006C758
 * 3. Sprite index -> LUT[bike][index] -> palette index -> RGB color
 */
export class DatToSpritesheet {
  private readonly frames: DatFrame[];
  private readonly palette?: PaletteColor[];
  private readonly options: Required<SpritesheetOptions>;
  private readonly lutLoader: LUTLoader;

  constructor(
    frames: DatFrame[],
    palette?: PaletteColor[],
    options: SpritesheetOptions = {}
  ) {
    this.frames = frames;
    this.palette = palette;
    this.lutLoader = getLUTLoader();
    this.options = {
      paletteOffset: 0,
      transparentIndex: 0,
      indexMapMode: false,
      useLUT: false,
      bikeId: 0,
      ...options,
    };
  }

  /**
   * Generate PNG spritesheet from frames
   */
  generate(): Buffer {
    if (this.frames.length === 0) {
      throw new Error("No frames provided for spritesheet generation");
    }

    const maxWidth = Math.max(...this.frames.map((f) => f.width));
    const totalHeight = this.frames.reduce((sum, f) => sum + f.height, 0);

    const png = new PNG({
      width: maxWidth,
      height: totalHeight,
      colorType: 6, // RGBA
    });

    const lut = this.options.useLUT
      ? this.lutLoader.getLUT(this.options.bikeId)
      : null;

    let currentY = 0;

    for (const frame of this.frames) {
      const offsetX = Math.floor((maxWidth - frame.width) / 2);
      this.renderFrame(frame, png, currentY, offsetX, lut);
      currentY += frame.height;
    }

    return PNG.sync.write(png);
  }

  /**
   * Render a single frame into the PNG buffer
   */
  private renderFrame(
    frame: DatFrame,
    png: PNG,
    offsetY: number,
    offsetX: number,
    lut: number[] | null
  ): void {
    for (let y = 0; y < frame.height; y++) {
      for (let x = 0; x < frame.width; x++) {
        const pixelIndex = frame.data[y * frame.width + x];
        const targetX = offsetX + x;
        const pngOffset = ((offsetY + y) * png.width + targetX) * 4;

        this.writePixel(png, pngOffset, pixelIndex, lut);
      }
    }
  }

  /**
   * Write a single pixel to the PNG buffer
   */
  private writePixel(
    png: PNG,
    offset: number,
    pixelIndex: number,
    lut: number[] | null
  ): void {
    // Transparent pixel
    if (pixelIndex === this.options.transparentIndex) {
      png.data[offset] = 0;
      png.data[offset + 1] = 0;
      png.data[offset + 2] = 0;
      png.data[offset + 3] = 0;
      return;
    }

    // Index map mode: store raw index as grayscale
    if (this.options.indexMapMode || !this.palette) {
      png.data[offset] = pixelIndex;
      png.data[offset + 1] = pixelIndex;
      png.data[offset + 2] = pixelIndex;
      png.data[offset + 3] = 255;
      return;
    }

    // LUT mode: remap index then lookup color
    const finalIndex = lut ? lut[pixelIndex] : pixelIndex;
    const color = this.palette[finalIndex];

    png.data[offset] = color.r;
    png.data[offset + 1] = color.g;
    png.data[offset + 2] = color.b;
    png.data[offset + 3] = 255;
  }

  /**
   * Generate all 15 bike variations using LUT-based rendering
   */
  generateAllBikeVariations(
    basePalette: PaletteColor[],
    outputDir: string,
    baseName: string
  ): string[] {
    const createdFiles: string[] = [];

    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    if (!this.lutLoader.isLoaded()) {
      console.warn("Warning: LUTs not loaded. Colors may be incorrect.");
    }

    for (let bikeId = 0; bikeId < 15; bikeId++) {
      const bikeSpritesheet = new DatToSpritesheet(this.frames, basePalette, {
        transparentIndex: this.options.transparentIndex,
        indexMapMode: false,
        useLUT: true,
        bikeId: bikeId,
      });

      const pngBuffer = bikeSpritesheet.generate();
      const filePath = path.join(outputDir, `${baseName}_${bikeId}.png`);
      fs.writeFileSync(filePath, pngBuffer);
      createdFiles.push(filePath);

      console.log(`Generated: ${filePath}`);
    }

    // Save metadata
    const metadataPath = path.join(outputDir, `${baseName}_variations.json`);
    fs.writeFileSync(
      metadataPath,
      JSON.stringify(
        {
          baseName,
          totalVariations: 15,
          variations: Array.from({ length: 15 }, (_, i) => ({
            id: i,
            fileName: `${baseName}_${i}.png`,
          })),
          method: "LUT-based rendering (neparij's discovery)",
          lutSource: "ROADRASH.EXE v1.0a at offset 0x0006C758",
        },
        null,
        2
      )
    );
    createdFiles.push(metadataPath);

    console.log(`\nGenerated 15 variations in: ${outputDir}`);
    return createdFiles;
  }
}
