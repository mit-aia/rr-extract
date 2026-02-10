import * as fs from "fs";
import * as path from "path";

/**
 * LUT Loader for Road Rash HIBOB sprites
 * 
 * Road Rash uses 15 LUT tables (256 bytes each) stored in ROADRASH.EXE
 * at offset 0x0006C758. Each LUT remaps sprite pixel indices to palette indices.
 * 
 * Source: neparij's discovery on SourceForge (Dec 18, 2025)
 * Address: 0x0006C758 for Road Rash v1.0a (Fri 08-23-1996)
 */

export interface LUTData {
  source: string;
  offset: string;
  description: string;
  luts: number[][]; // 15 arrays of 256 bytes each
}

export class LUTLoader {
  private luts: number[][] | null = null;
  private loaded = false;

  /**
   * Load LUTs from the JSON file
   */
  public load(lutsPath: string): boolean {
    try {
      if (!fs.existsSync(lutsPath)) {
        console.warn(`LUT file not found: ${lutsPath}`);
        return false;
      }

      const data: LUTData = JSON.parse(fs.readFileSync(lutsPath, "utf-8"));
      
      if (!data.luts || data.luts.length !== 15) {
        console.warn(`Invalid LUT data: expected 15 tables, got ${data.luts?.length || 0}`);
        return false;
      }

      // Validate each LUT has 256 entries
      for (let i = 0; i < 15; i++) {
        if (data.luts[i].length !== 256) {
          console.warn(`Invalid LUT ${i}: expected 256 entries, got ${data.luts[i].length}`);
          return false;
        }
      }

      this.luts = data.luts;
      this.loaded = true;
      console.log(`Loaded ${data.luts.length} LUTs from ${lutsPath}`);
      console.log(`Source: ${data.source}`);
      console.log(`Offset: ${data.offset}`);
      return true;
    } catch (err) {
      console.error(`Failed to load LUTs: ${err}`);
      return false;
    }
  }

  /**
   * Get the LUT for a specific bike (0-14)
   */
  public getLUT(bikeId: number): number[] | null {
    if (!this.loaded || !this.luts) {
      return null;
    }
    
    if (bikeId < 0 || bikeId >= 15) {
      console.warn(`Invalid bike ID: ${bikeId}, must be 0-14`);
      return null;
    }
    
    return this.luts[bikeId];
  }

  /**
   * Remap a sprite pixel index using the LUT
   * @param spriteIndex The index from HIBOB.DAT pixel data (0-255)
   * @param bikeId The bike ID (0-14)
   * @returns The remapped palette index, or the original index if no LUT loaded
   */
  public remap(spriteIndex: number, bikeId: number): number {
    const lut = this.getLUT(bikeId);
    if (!lut) {
      return spriteIndex; // Fallback to direct mapping
    }
    return lut[spriteIndex];
  }

  /**
   * Check if LUTs are loaded
   */
  public isLoaded(): boolean {
    return this.loaded;
  }

  /**
   * Get all 15 LUTs
   */
  public getAllLUTs(): number[][] | null {
    return this.luts;
  }

  /**
   * Create a palette that's remapped for a specific bike using the LUT
   * This creates a "pre-remapped" palette where palette[spriteIndex] = originalPalette[lut[spriteIndex]]
   */
  public createRemappedPalette(
    originalPalette: { r: number; g: number; b: number }[],
    bikeId: number
  ): { r: number; g: number; b: number }[] | null {
    const lut = this.getLUT(bikeId);
    if (!lut) {
      return null;
    }

    // Create remapped palette: for each sprite index, get the color from the mapped palette index
    const remappedPalette: { r: number; g: number; b: number }[] = [];
    
    for (let spriteIndex = 0; spriteIndex < 256; spriteIndex++) {
      const paletteIndex = lut[spriteIndex];
      if (paletteIndex < originalPalette.length) {
        remappedPalette[spriteIndex] = { ...originalPalette[paletteIndex] };
      } else {
        // Fallback for out-of-range indices
        remappedPalette[spriteIndex] = { r: 255, g: 0, b: 255 }; // Magenta for errors
      }
    }

    return remappedPalette;
  }
}

// Singleton instance
let lutLoaderInstance: LUTLoader | null = null;

export function getLUTLoader(): LUTLoader {
  if (!lutLoaderInstance) {
    lutLoaderInstance = new LUTLoader();
  }
  return lutLoaderInstance;
}

export function resetLUTLoader(): void {
  lutLoaderInstance = null;
}
