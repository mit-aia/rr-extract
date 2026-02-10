import * as fs from "fs";
import * as path from "path";
import { PNG } from "pngjs";

/**
 * PaletteTool
 *
 * Converts Road Rash PALETTE.RAW into JSON and a visual PNG preview.
 */
export class PaletteConverter {
  constructor(raw: Buffer, outputDir: string) {
    const paletteEntries: {
      index: number;
      r: number;
      g: number;
      b: number;
      hex: string;
    }[] = [];

    // 1. Generate JSON
    for (let i = 0; i < 256; i++) {
      const offset = i * 4;
      // Note: Based on our findings, we treat the raw order as R, G, B, A (or X)
      const r = raw[offset];
      const g = raw[offset + 1];
      const b = raw[offset + 2];

      const toHex = (v: number) =>
        v.toString(16).padStart(2, "0").toUpperCase();
      const hex = `#${toHex(r)}${toHex(g)}${toHex(b)}`;

      paletteEntries.push({ index: i, r, g, b, hex });
    }

    const jsonPath = path.join(outputDir, "palette.json");
    fs.writeFileSync(jsonPath, JSON.stringify(paletteEntries, null, 2));

    // 2. Generate Preview PNG (16x16 grid of 16x16 pixels per color)
    const swatchSize = 16;
    const gridCount = 16; // 16x16 = 256 colors
    const imgSize = swatchSize * gridCount;

    const png = new PNG({ width: imgSize, height: imgSize });

    for (let i = 0; i < 256; i++) {
      const entry = paletteEntries[i];
      const gridX = i % gridCount;
      const gridY = Math.floor(i / gridCount);

      for (let py = 0; py < swatchSize; py++) {
        for (let px = 0; px < swatchSize; px++) {
          const x = gridX * swatchSize + px;
          const y = gridY * swatchSize + py;
          const pngOffset = (y * imgSize + x) * 4;

          png.data[pngOffset] = entry.r;
          png.data[pngOffset + 1] = entry.g;
          png.data[pngOffset + 2] = entry.b;
          png.data[pngOffset + 3] = 255;
        }
      }
    }

    const pngPath = path.join(outputDir, "palette_preview.png");
    fs.writeFileSync(pngPath, PNG.sync.write(png));

    console.log(`Palette processed successfully!`);
    console.log(`JSON Data: ${jsonPath}`);
    console.log(`Preview:   ${pngPath}`);
  }
}
