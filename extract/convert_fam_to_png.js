#!/usr/bin/env node
/**
 * Convert decompressed FAM files to PNG images
 * Uses pngjs library
 */

const fs = require('fs');
const path = require('path');
const PNG = require('pngjs').PNG;

const inputDir = 'output/fam_decompressed';
const outputDir = 'output/fam_images';

// Create output directory
if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
}

// Get all .bin files
const files = fs.readdirSync(inputDir)
    .filter(f => f.endsWith('.bin'))
    .sort();

console.log(`Converting ${files.length} files...\n`);

// Try different dimensions
const dims = [
    { w: 320, h: 256 },
    { w: 256, h: 320 },
    { w: 512, h: 160 },
    { w: 160, h: 512 },
    { w: 400, h: 256 },
    { w: 256, h: 400 },
    { w: 320, h: 320 },
    { w: 256, h: 256 },
];

for (const filename of files.slice(0, 10)) { // First 10 only
    console.log(`Converting ${filename}...`);
    
    const inputPath = path.join(inputDir, filename);
    const data = fs.readFileSync(inputPath);
    
    for (const dim of dims) {
        const needed = dim.w * dim.h;
        
        if (data.length >= needed) {
            const png = new PNG({ width: dim.w, height: dim.h });
            
            for (let y = 0; y < dim.h; y++) {
                for (let x = 0; x < dim.w; x++) {
                    const idx = y * dim.w + x;
                    const pixel = data[idx] || 0;
                    const offset = (y * dim.w + x) * 4;
                    
                    // Grayscale
                    png.data[offset] = pixel;
                    png.data[offset + 1] = pixel;
                    png.data[offset + 2] = pixel;
                    png.data[offset + 3] = 255;
                }
            }
            
            const outName = filename.replace('.bin', `_${dim.w}x${dim.h}.png`);
            const outPath = path.join(outputDir, outName);
            fs.writeFileSync(outPath, PNG.sync.write(png));
            console.log(`  -> ${outName}`);
        }
    }
}

console.log(`\nDone! Images saved to: ${outputDir}/`);
